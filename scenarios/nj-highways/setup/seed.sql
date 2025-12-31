-- NJ Highways Scenario - Seed Data
-- Deterministic test data for NJ highway analysis

-- I-95 Roadworks (15 events)
INSERT INTO road_events (id, event_type, road_name, road_class, state, county, lat_start, lng_start, lat_end, lng_end, geohash, start_time, end_time, description, severity, lanes_affected, source)
VALUES
    ('nj-i95-rw-001', 'roadwork', 'I-95', 'interstate', 'NJ', 'Essex', 40.7357, -74.1724, 40.7401, -74.1698, 'dr5regy', '2024-01-10T08:00:00Z', '2024-01-20T18:00:00Z', 'Bridge deck repair - Newark Bay Bridge', 'high', 2, 'synthetic'),
    ('nj-i95-rw-002', 'roadwork', 'I-95', 'interstate', 'NJ', 'Essex', 40.7412, -74.1687, 40.7456, -74.1654, 'dr5regz', '2024-01-11T07:00:00Z', '2024-01-25T19:00:00Z', 'Joint replacement', 'medium', 1, 'synthetic'),
    ('nj-i95-rw-003', 'roadwork', 'I-95', 'interstate', 'NJ', 'Hudson', 40.7523, -74.1543, 40.7567, -74.1512, 'dr5ren2', '2024-01-12T06:00:00Z', '2024-01-22T20:00:00Z', 'Guardrail installation', 'low', 1, 'synthetic'),
    ('nj-i95-rw-004', 'roadwork', 'I-95', 'interstate', 'NJ', 'Hudson', 40.7634, -74.1432, 40.7678, -74.1401, 'dr5ren5', '2024-01-08T09:00:00Z', '2024-01-18T17:00:00Z', 'Pothole repair', 'low', 1, 'synthetic'),
    ('nj-i95-rw-005', 'roadwork', 'I-95', 'interstate', 'NJ', 'Bergen', 40.7745, -74.1321, 40.7789, -74.1290, 'dr5rep8', '2024-01-09T10:00:00Z', '2024-01-19T16:00:00Z', 'Lane marking', 'low', 1, 'synthetic'),
    ('nj-i95-rw-006', 'roadwork', 'I-95', 'interstate', 'NJ', 'Bergen', 40.7856, -74.1210, 40.7900, -74.1179, 'dr5repb', '2024-01-13T08:00:00Z', '2024-01-28T18:00:00Z', 'Drainage work', 'medium', 1, 'synthetic'),
    ('nj-i95-rw-007', 'roadwork', 'I-95', 'interstate', 'NJ', 'Bergen', 40.7967, -74.1099, 40.8011, -74.1068, 'dr5repd', '2024-01-14T07:00:00Z', '2024-01-24T19:00:00Z', 'Signage replacement', 'low', 0, 'synthetic'),
    ('nj-i95-rw-008', 'roadwork', 'I-95', 'interstate', 'NJ', 'Bergen', 40.8078, -74.0988, 40.8122, -74.0957, 'dr5repf', '2024-01-15T06:00:00Z', '2024-01-30T20:00:00Z', 'Barrier repair', 'medium', 1, 'synthetic'),
    ('nj-i95-rw-009', 'roadwork', 'I-95', 'interstate', 'NJ', 'Bergen', 40.8189, -74.0877, 40.8233, -74.0846, 'dr5reph', '2024-01-10T09:00:00Z', '2024-01-21T17:00:00Z', 'Pavement patching', 'low', 1, 'synthetic'),
    ('nj-i95-rw-010', 'roadwork', 'I-95', 'interstate', 'NJ', 'Bergen', 40.8300, -74.0766, 40.8344, -74.0735, 'dr5repj', '2024-01-11T10:00:00Z', '2024-01-26T16:00:00Z', 'Expansion joint repair', 'high', 2, 'synthetic'),
    ('nj-i95-rw-011', 'roadwork', 'I-95', 'interstate', 'NJ', 'Bergen', 40.8411, -74.0655, 40.8455, -74.0624, 'dr5repm', '2024-01-12T08:00:00Z', '2024-01-23T18:00:00Z', 'Concrete repair', 'medium', 1, 'synthetic'),
    ('nj-i95-rw-012', 'roadwork', 'I-95', 'interstate', 'NJ', 'Bergen', 40.8522, -74.0544, 40.8566, -74.0513, 'dr5repp', '2024-01-13T07:00:00Z', '2024-01-27T19:00:00Z', 'Resurfacing', 'high', 2, 'synthetic'),
    ('nj-i95-rw-013', 'roadwork', 'I-95', 'interstate', 'NJ', 'Bergen', 40.8633, -74.0433, 40.8677, -74.0402, 'dr5repr', '2024-01-14T06:00:00Z', '2024-01-29T20:00:00Z', 'Bridge inspection', 'low', 1, 'synthetic'),
    ('nj-i95-rw-014', 'roadwork', 'I-95', 'interstate', 'NJ', 'Bergen', 40.8744, -74.0322, 40.8788, -74.0291, 'dr5rept', '2024-01-15T09:00:00Z', '2024-01-31T17:00:00Z', 'Cable replacement', 'medium', 1, 'synthetic'),
    ('nj-i95-rw-015', 'roadwork', 'I-95', 'interstate', 'NJ', 'Bergen', 40.8855, -74.0211, 40.8899, -74.0180, 'dr5repv', '2024-01-16T10:00:00Z', '2024-02-01T16:00:00Z', 'Light pole installation', 'low', 0, 'synthetic');

-- Route 1 Roadworks (12 events)
INSERT INTO road_events (id, event_type, road_name, road_class, state, county, lat_start, lng_start, lat_end, lng_end, geohash, start_time, end_time, description, severity, lanes_affected, source)
VALUES
    ('nj-rt1-rw-001', 'roadwork', 'Route 1', 'highway', 'NJ', 'Mercer', 40.2845, -74.7234, 40.2889, -74.7203, 'dr4e9gy', '2024-01-10T08:00:00Z', '2024-01-20T18:00:00Z', 'Intersection improvement', 'high', 2, 'synthetic'),
    ('nj-rt1-rw-002', 'roadwork', 'Route 1', 'highway', 'NJ', 'Mercer', 40.2956, -74.7123, 40.3000, -74.7092, 'dr4e9h2', '2024-01-11T07:00:00Z', '2024-01-21T19:00:00Z', 'Traffic signal upgrade', 'medium', 1, 'synthetic'),
    ('nj-rt1-rw-003', 'roadwork', 'Route 1', 'highway', 'NJ', 'Mercer', 40.3067, -74.7012, 40.3111, -74.6981, 'dr4e9h5', '2024-01-12T06:00:00Z', '2024-01-22T20:00:00Z', 'Sidewalk construction', 'low', 0, 'synthetic'),
    ('nj-rt1-rw-004', 'roadwork', 'Route 1', 'highway', 'NJ', 'Middlesex', 40.3178, -74.6901, 40.3222, -74.6870, 'dr4e9h8', '2024-01-13T09:00:00Z', '2024-01-23T17:00:00Z', 'Drainage installation', 'medium', 1, 'synthetic'),
    ('nj-rt1-rw-005', 'roadwork', 'Route 1', 'highway', 'NJ', 'Middlesex', 40.3289, -74.6790, 40.3333, -74.6759, 'dr4e9hb', '2024-01-14T10:00:00Z', '2024-01-24T16:00:00Z', 'Curb replacement', 'low', 1, 'synthetic'),
    ('nj-rt1-rw-006', 'roadwork', 'Route 1', 'highway', 'NJ', 'Middlesex', 40.3400, -74.6679, 40.3444, -74.6648, 'dr4e9hd', '2024-01-15T08:00:00Z', '2024-01-25T18:00:00Z', 'Utility relocation', 'high', 2, 'synthetic'),
    ('nj-rt1-rw-007', 'roadwork', 'Route 1', 'highway', 'NJ', 'Middlesex', 40.3511, -74.6568, 40.3555, -74.6537, 'dr4e9hf', '2024-01-10T07:00:00Z', '2024-01-26T19:00:00Z', 'Median work', 'medium', 1, 'synthetic'),
    ('nj-rt1-rw-008', 'roadwork', 'Route 1', 'highway', 'NJ', 'Middlesex', 40.3622, -74.6457, 40.3666, -74.6426, 'dr4e9hh', '2024-01-11T06:00:00Z', '2024-01-27T20:00:00Z', 'Striping', 'low', 1, 'synthetic'),
    ('nj-rt1-rw-009', 'roadwork', 'Route 1', 'highway', 'NJ', 'Middlesex', 40.3733, -74.6346, 40.3777, -74.6315, 'dr4e9hj', '2024-01-12T09:00:00Z', '2024-01-28T17:00:00Z', 'ADA ramp installation', 'low', 0, 'synthetic'),
    ('nj-rt1-rw-010', 'roadwork', 'Route 1', 'highway', 'NJ', 'Middlesex', 40.3844, -74.6235, 40.3888, -74.6204, 'dr4e9hm', '2024-01-13T10:00:00Z', '2024-01-29T16:00:00Z', 'Bridge painting', 'medium', 1, 'synthetic'),
    ('nj-rt1-rw-011', 'roadwork', 'Route 1', 'highway', 'NJ', 'Middlesex', 40.3955, -74.6124, 40.3999, -74.6093, 'dr4e9hp', '2024-01-14T08:00:00Z', '2024-01-30T18:00:00Z', 'Guardrail update', 'medium', 1, 'synthetic'),
    ('nj-rt1-rw-012', 'roadwork', 'Route 1', 'highway', 'NJ', 'Middlesex', 40.4066, -74.6013, 40.4110, -74.5982, 'dr4e9hr', '2024-01-15T07:00:00Z', '2024-01-31T19:00:00Z', 'Sign installation', 'low', 0, 'synthetic');

-- I-78 Roadworks (8 events)
INSERT INTO road_events (id, event_type, road_name, road_class, state, county, lat_start, lng_start, lat_end, lng_end, geohash, start_time, end_time, description, severity, lanes_affected, source)
VALUES
    ('nj-i78-rw-001', 'roadwork', 'I-78', 'interstate', 'NJ', 'Union', 40.6723, -74.3012, 40.6767, -74.2981, 'dr5qvgy', '2024-01-10T08:00:00Z', '2024-02-15T18:00:00Z', 'Lane widening project - Phase 1', 'critical', 3, 'synthetic'),
    ('nj-i78-rw-002', 'roadwork', 'I-78', 'interstate', 'NJ', 'Union', 40.6834, -74.2901, 40.6878, -74.2870, 'dr5qvh2', '2024-01-11T07:00:00Z', '2024-02-20T19:00:00Z', 'Lane widening project - Phase 2', 'critical', 3, 'synthetic'),
    ('nj-i78-rw-003', 'roadwork', 'I-78', 'interstate', 'NJ', 'Somerset', 40.6945, -74.2790, 40.6989, -74.2759, 'dr5qvh5', '2024-01-12T06:00:00Z', '2024-01-28T20:00:00Z', 'Sound wall construction', 'medium', 1, 'synthetic'),
    ('nj-i78-rw-004', 'roadwork', 'I-78', 'interstate', 'NJ', 'Somerset', 40.7056, -74.2679, 40.7100, -74.2648, 'dr5qvh8', '2024-01-13T09:00:00Z', '2024-01-29T17:00:00Z', 'Bridge deck overlay', 'high', 2, 'synthetic'),
    ('nj-i78-rw-005', 'roadwork', 'I-78', 'interstate', 'NJ', 'Hunterdon', 40.7167, -74.2568, 40.7211, -74.2537, 'dr5qvhb', '2024-01-14T10:00:00Z', '2024-01-30T16:00:00Z', 'Drainage improvement', 'medium', 1, 'synthetic'),
    ('nj-i78-rw-006', 'roadwork', 'I-78', 'interstate', 'NJ', 'Hunterdon', 40.7278, -74.2457, 40.7322, -74.2426, 'dr5qvhd', '2024-01-15T08:00:00Z', '2024-01-31T18:00:00Z', 'Embankment stabilization', 'medium', 1, 'synthetic'),
    ('nj-i78-rw-007', 'roadwork', 'I-78', 'interstate', 'NJ', 'Hunterdon', 40.7389, -74.2346, 40.7433, -74.2315, 'dr5qvhf', '2024-01-10T07:00:00Z', '2024-02-01T19:00:00Z', 'Pavement reconstruction', 'high', 2, 'synthetic'),
    ('nj-i78-rw-008', 'roadwork', 'I-78', 'interstate', 'NJ', 'Warren', 40.7500, -74.2235, 40.7544, -74.2204, 'dr5qvhh', '2024-01-11T06:00:00Z', '2024-02-05T20:00:00Z', 'Interchange modification', 'critical', 2, 'synthetic');

-- I-280 Roadworks (5 events)
INSERT INTO road_events (id, event_type, road_name, road_class, state, county, lat_start, lng_start, lat_end, lng_end, geohash, start_time, end_time, description, severity, lanes_affected, source)
VALUES
    ('nj-i280-rw-001', 'roadwork', 'I-280', 'interstate', 'NJ', 'Essex', 40.7623, -74.2312, 40.7667, -74.2281, 'dr5rvgy', '2024-01-10T08:00:00Z', '2024-01-25T18:00:00Z', 'Full-depth resurfacing', 'high', 2, 'synthetic'),
    ('nj-i280-rw-002', 'roadwork', 'I-280', 'interstate', 'NJ', 'Essex', 40.7734, -74.2201, 40.7778, -74.2170, 'dr5rvh2', '2024-01-11T07:00:00Z', '2024-01-26T19:00:00Z', 'Milling and paving', 'high', 2, 'synthetic'),
    ('nj-i280-rw-003', 'roadwork', 'I-280', 'interstate', 'NJ', 'Essex', 40.7845, -74.2090, 40.7889, -74.2059, 'dr5rvh5', '2024-01-12T06:00:00Z', '2024-01-27T20:00:00Z', 'Crack sealing', 'low', 1, 'synthetic'),
    ('nj-i280-rw-004', 'roadwork', 'I-280', 'interstate', 'NJ', 'Essex', 40.7956, -74.1979, 40.8000, -74.1948, 'dr5rvh8', '2024-01-13T09:00:00Z', '2024-01-28T17:00:00Z', 'Rumble strip installation', 'low', 0, 'synthetic'),
    ('nj-i280-rw-005', 'roadwork', 'I-280', 'interstate', 'NJ', 'Essex', 40.8067, -74.1868, 40.8111, -74.1837, 'dr5rvhb', '2024-01-14T10:00:00Z', '2024-01-29T16:00:00Z', 'Shoulder repair', 'medium', 1, 'synthetic');

-- I-95 Closures (3 events - some overlapping for testing)
INSERT INTO road_events (id, event_type, road_name, road_class, state, county, lat_start, lng_start, lat_end, lng_end, geohash, start_time, end_time, description, severity, lanes_affected, source)
VALUES
    ('nj-i95-cl-001', 'closure', 'I-95', 'interstate', 'NJ', 'Essex', 40.7357, -74.1724, 40.7401, -74.1698, 'dr5regy', '2024-01-15T22:00:00Z', '2024-01-16T05:00:00Z', 'Full closure for bridge work', 'critical', 4, 'synthetic'),
    ('nj-i95-cl-002', 'closure', 'I-95', 'interstate', 'NJ', 'Essex', 40.7412, -74.1687, 40.7456, -74.1654, 'dr5regz', '2024-01-15T23:00:00Z', '2024-01-16T04:00:00Z', 'Full closure for crane operation', 'critical', 4, 'synthetic'),
    ('nj-i95-cl-003', 'closure', 'I-95', 'interstate', 'NJ', 'Bergen', 40.8300, -74.0766, 40.8344, -74.0735, 'dr5repj', '2024-01-20T21:00:00Z', '2024-01-21T06:00:00Z', 'Night closure for equipment move', 'high', 4, 'synthetic');

-- GW Bridge Closures (2 events)
INSERT INTO road_events (id, event_type, road_name, road_class, state, county, lat_start, lng_start, lat_end, lng_end, geohash, start_time, end_time, description, severity, lanes_affected, source)
VALUES
    ('nj-gwb-cl-001', 'closure', 'George Washington Bridge', 'interstate', 'NJ', 'Bergen', 40.8517, -73.9527, 40.8520, -73.9520, 'dr5x1gy', '2024-01-13T00:00:00Z', '2024-01-14T06:00:00Z', 'Weekend maintenance - lower level', 'high', 3, 'synthetic'),
    ('nj-gwb-cl-002', 'closure', 'George Washington Bridge', 'interstate', 'NJ', 'Bergen', 40.8517, -73.9527, 40.8520, -73.9520, 'dr5x1gy', '2024-01-20T00:00:00Z', '2024-01-21T06:00:00Z', 'Weekend maintenance - upper level', 'high', 3, 'synthetic');
