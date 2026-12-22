# Operations: delta for #176

## ADDED Requirements

### Requirement: The logs hold no session cookie and no authorization header

No log line of the API SHALL hold the value of a request `cookie` header, of a request `authorization` header or of a response `set-cookie` header, whatever the outcome of the request and the level of the line. Where a line lists the headers and one of these was present, the line SHALL show the text `[Redacted]` as its value.

#### Scenario: A signed-in request succeeds

- GIVEN a running API and a user who has signed in
- WHEN the user sends a request with the session cookie and an `authorization` header and gets a 200
- THEN the output of the API holds neither the value of the session cookie nor the value of the `authorization` header
- AND the request line shows `[Redacted]` for both headers

#### Scenario: A request fails

- GIVEN a running API
- WHEN a client sends a cookie and an `authorization` header with requests that end with 401, 404 and 500
- THEN the output of the API holds neither value, in the request lines and in the line of the unhandled exception

#### Scenario: A response sets cookies

- GIVEN the logger configuration of the API for `development`, `test` or `production`
- WHEN a logged response sets one cookie or several cookies
- THEN no log line holds the value of a cookie, and the request line shows `[Redacted]` for `set-cookie`

### Requirement: The request line describes the request

The system SHALL log one line for each request that reaches the request logger, with the method, the URL, the status code, the duration and all request and response headers. Only the values of `cookie`, `authorization` and `set-cookie` SHALL be replaced.

#### Scenario: The other parts of the line are kept

- GIVEN a running API
- WHEN a client sends a request with a cookie, an `authorization` header and a header of its own
- THEN the request line holds the method, the URL, the status code and the duration
- AND it holds the client's own header and the `content-type` of the response with their values
