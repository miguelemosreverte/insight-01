/**
 * Memory Compactor for Claude Runner
 *
 * Implements summarization logic using Claude Haiku model
 * to compress conversation history while preserving key information.
 */

import Anthropic from '@anthropic-ai/sdk';
import type {
    Message,
    Entity,
    ArtifactReference,
    CompactionOptions,
    CompactionResult,
} from './types.js';

// =============================================================================
// Types
// =============================================================================

type SummaryModel = 'haiku' | 'sonnet' | 'opus';

const MODEL_MAP: Record<SummaryModel, string> = {
    haiku: 'claude-3-5-haiku-latest',
    sonnet: 'claude-sonnet-4-20250514',
    opus: 'claude-opus-4-20250514',
};

// =============================================================================
// Compactor Class
// =============================================================================

/**
 * Compacts conversation messages into summaries
 */
export class Compactor {
    private client: Anthropic | null = null;
    private model: string;

    constructor(summaryModel: SummaryModel = 'haiku') {
        this.model = MODEL_MAP[summaryModel];
    }

    /**
     * Get or create Anthropic client
     */
    private getClient(): Anthropic {
        if (!this.client) {
            this.client = new Anthropic();
        }
        return this.client;
    }

    /**
     * Compact a list of messages into a summary
     */
    async compactMessages(
        messages: Message[],
        existingSummary: string | null,
        options: CompactionOptions = {}
    ): Promise<CompactionResult> {
        const {
            preserveArtifacts = true,
            preserveEntities = true,
            maxSummaryTokens = 500,
        } = options;

        // Extract entities and artifacts before summarization
        const entities = preserveEntities ? this.extractEntities(messages) : [];
        const artifacts = preserveArtifacts ? this.extractArtifactReferences(messages) : [];

        // Calculate tokens being compacted
        const tokensBefore = messages.reduce((sum, m) => sum + (m.tokenCount ?? 0), 0);

        // Generate summary
        const summary = await this.generateSummary(
            messages,
            existingSummary,
            entities,
            artifacts,
            maxSummaryTokens
        );

        // Estimate tokens after
        const tokensAfter = Math.ceil(summary.length / 4);

        return {
            summary,
            messagesCompacted: messages.length,
            tokensSaved: Math.max(0, tokensBefore - tokensAfter),
            preservedEntities: entities,
            preservedArtifacts: artifacts,
        };
    }

    /**
     * Generate a summary using Claude
     */
    private async generateSummary(
        messages: Message[],
        existingSummary: string | null,
        entities: Entity[],
        artifacts: ArtifactReference[],
        maxTokens: number
    ): Promise<string> {
        const client = this.getClient();

        // Format messages for summarization
        const formattedMessages = messages
            .map((m) => `[${m.role.toUpperCase()}]: ${m.content}`)
            .join('\n\n');

        // Format entities
        const entityList = entities.length > 0
            ? `\n\nKey entities mentioned:\n${entities.map((e) => `- ${e.type}: ${e.value}`).join('\n')}`
            : '';

        // Format artifacts
        const artifactList = artifacts.length > 0
            ? `\n\nArtifacts created:\n${artifacts.map((a) => `- ${a.type}: ${a.description}`).join('\n')}`
            : '';

        // Build prompt
        const prompt = `Summarize the following conversation history for a road intelligence analysis session.
Focus on:
1. What data queries were performed
2. What insights or findings were discovered
3. What visualizations were created
4. The current state of the analysis (filters, focus areas)

${existingSummary ? `Previous summary:\n${existingSummary}\n\n` : ''}
New conversation to summarize:
${formattedMessages}
${entityList}
${artifactList}

Provide a concise summary (max ${maxTokens} tokens) that captures the key context needed to continue the conversation.`;

        try {
            const response = await client.messages.create({
                model: this.model,
                max_tokens: maxTokens,
                messages: [
                    {
                        role: 'user',
                        content: prompt,
                    },
                ],
            });

            // Extract text from response
            const textBlock = response.content.find((block) => block.type === 'text');
            return textBlock?.type === 'text' ? textBlock.text : '';
        } catch (error) {
            console.error('[Compactor] Failed to generate summary:', error);
            // Fallback to simple extraction
            return this.generateFallbackSummary(messages, existingSummary, entities);
        }
    }

    /**
     * Generate a fallback summary without API call
     */
    private generateFallbackSummary(
        messages: Message[],
        existingSummary: string | null,
        entities: Entity[]
    ): string {
        const parts: string[] = [];

        if (existingSummary) {
            parts.push(`Previous: ${existingSummary}`);
        }

        // Extract key information from messages
        const userQueries = messages
            .filter((m) => m.role === 'user')
            .map((m) => m.content.slice(0, 100))
            .slice(-3);

        if (userQueries.length > 0) {
            parts.push(`Recent queries: ${userQueries.join('; ')}`);
        }

        // Add entity context
        if (entities.length > 0) {
            const entitySummary = entities
                .slice(0, 10)
                .map((e) => e.value)
                .join(', ');
            parts.push(`Key entities: ${entitySummary}`);
        }

        // Count artifacts
        const artifactCount = messages.reduce(
            (count, m) => count + (m.metadata?.artifacts?.length ?? 0),
            0
        );
        if (artifactCount > 0) {
            parts.push(`Created ${artifactCount} visualization(s)`);
        }

        return parts.join('. ');
    }

    /**
     * Extract all entities from messages
     */
    private extractEntities(messages: Message[]): Entity[] {
        const entityMap = new Map<string, Entity>();

        for (const message of messages) {
            if (message.metadata?.entities) {
                for (const entity of message.metadata.entities) {
                    const key = `${entity.type}:${entity.value}`;
                    if (!entityMap.has(key)) {
                        entityMap.set(key, entity);
                    }
                }
            }
        }

        // Also extract entities from content using patterns
        const extractedEntities = this.extractEntitiesFromContent(messages);
        for (const entity of extractedEntities) {
            const key = `${entity.type}:${entity.value}`;
            if (!entityMap.has(key)) {
                entityMap.set(key, entity);
            }
        }

        return Array.from(entityMap.values());
    }

    /**
     * Extract entities from message content using patterns
     */
    private extractEntitiesFromContent(messages: Message[]): Entity[] {
        const entities: Entity[] = [];
        const allContent = messages.map((m) => m.content).join(' ');

        // Extract state codes (2 uppercase letters)
        const statePattern = /\b([A-Z]{2})\b/g;
        let match;
        while ((match = statePattern.exec(allContent)) !== null) {
            const code = match[1];
            // Only include if it looks like a state code
            if (this.isLikelyStateCode(code)) {
                entities.push({
                    type: 'state',
                    value: code,
                    normalized: code,
                });
            }
        }

        // Extract road names (I-XX, US-XX, Route XX, etc.)
        const roadPattern = /\b(I-\d+|US-\d+|Route\s*\d+|Highway\s*\d+|SR-?\d+)\b/gi;
        while ((match = roadPattern.exec(allContent)) !== null) {
            entities.push({
                type: 'road',
                value: match[1],
                normalized: match[1].toUpperCase().replace(/\s+/g, ' '),
            });
        }

        // Extract dates
        const datePattern = /\b(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4})\b/g;
        while ((match = datePattern.exec(allContent)) !== null) {
            entities.push({
                type: 'date',
                value: match[1],
            });
        }

        return entities;
    }

    /**
     * Check if a 2-letter code is likely a US state code
     */
    private isLikelyStateCode(code: string): boolean {
        const stateCodes = new Set([
            'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
            'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
            'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
            'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
            'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
            'DC',
        ]);
        return stateCodes.has(code);
    }

    /**
     * Extract artifact references from messages
     */
    private extractArtifactReferences(messages: Message[]): ArtifactReference[] {
        const references: ArtifactReference[] = [];

        for (const message of messages) {
            if (message.metadata?.artifacts) {
                for (const artifact of message.metadata.artifacts) {
                    references.push({
                        artifactId: artifact.id,
                        messageId: message.id,
                        description: artifact.title ?? `${artifact.type} artifact`,
                        type: artifact.type,
                    });
                }
            }
        }

        return references;
    }

    /**
     * Estimate if content is worth summarizing
     */
    shouldSummarize(messages: Message[], threshold: number = 1000): boolean {
        const totalTokens = messages.reduce((sum, m) => sum + (m.tokenCount ?? 0), 0);
        return totalTokens > threshold;
    }
}

// =============================================================================
// Factory Function
// =============================================================================

/**
 * Create a new Compactor instance
 */
export function createCompactor(model: SummaryModel = 'haiku'): Compactor {
    return new Compactor(model);
}
