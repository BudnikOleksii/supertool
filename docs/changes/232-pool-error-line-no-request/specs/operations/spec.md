## ADDED Requirements

### Requirement: The line of a pool error names no request

When a connection pool reports an error, the log line SHALL NOT hold `req` or any other field of a request, also when a request opened the connection. The lines that a request writes, its request line included, SHALL keep their `req`.

#### Scenario: A request opened the connection

- GIVEN a running API whose main pool holds an idle connection that a request to `GET /api/v1/health` opened
- WHEN PostgreSQL ends this connection
- THEN the line of the pool error holds no `req`

#### Scenario: The line holds only the fields of the error and of the logger

- GIVEN a pool that reports an error while the logging context of a request is active
- WHEN the error is logged
- THEN the line holds the level, the text `PostgreSQL pool error`, the error and its message, the name of the pool and the fields that the logger adds to every line, and nothing else

#### Scenario: The lines of a request keep their request

- GIVEN a running API whose database refuses connections
- WHEN a client sends `GET /api/v1/health`
- THEN the line of the failed database check and the request line both hold a `req` with the URL `/api/v1/health`
