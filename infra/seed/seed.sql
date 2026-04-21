CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL
);

CREATE TABLE IF NOT EXISTS operators (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    code VARCHAR(10) NOT NULL
);

CREATE TABLE IF NOT EXISTS aircraft (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tail_number VARCHAR(10) NOT NULL,
    status VARCHAR(50) NOT NULL
);

CREATE TABLE IF NOT EXISTS crew (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    base VARCHAR(5) NOT NULL
);

CREATE TABLE IF NOT EXISTS flights (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    flight_number VARCHAR(10) NOT NULL,
    status VARCHAR(50) NOT NULL,
    origin VARCHAR(5) NOT NULL,
    destination VARCHAR(5) NOT NULL
);

-- Fixture data for test operator, users, flight, crew, aircraft
INSERT INTO operators (name, code) VALUES ('Test Airlines', 'TA');
INSERT INTO users (email, role) VALUES ('dispatcher@test.com', 'DISPATCHER');
INSERT INTO users (email, role) VALUES ('crew@test.com', 'CREW_SCHEDULER');
INSERT INTO users (email, role) VALUES ('mcc@test.com', 'MCC');
INSERT INTO aircraft (tail_number, status) VALUES ('N123TA', 'SERVICEABLE');
INSERT INTO crew (name, base) VALUES ('Jane Doe', 'JFK');
INSERT INTO flights (flight_number, status, origin, destination) VALUES ('TA100', 'SCHEDULED', 'JFK', 'LAX');
