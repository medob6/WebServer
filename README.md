*This project has been created as part of the 42 curriculum by yaykhlf, yolaoual and mbousset.*

# Webserv

## Overview

`webserv` is a lightweight HTTP/1.1 web server written in C++98.

The goal of this project is to understand how a real web server works internally by rebuilding key features from scratch: socket management, request parsing, routing, response generation, CGI execution, and configuration-driven virtual hosts.

At a high level, this implementation provides:
- Multiple server blocks and ports via configuration files
- Route/location matching with method restrictions
- Static file serving
- Upload handling
- Autoindex support
- CGI execution for dynamic content
- Custom error pages and redirections

## Architecture

```mermaid
flowchart LR
    Socket["Non-blocking listener"] --> Poll["poll event loop"]
    Poll --> Parser["HTTP request parser"]
    Parser --> Router["Virtual host and location routing"]
    Router --> File["Static response or upload handler"]
    Router --> CGI["CGI child process"]
    File --> Poll
    CGI --> Poll
```

Mohamed Boussetta (`mbousset`) contributed to configuration parsing and validation, virtual-host handling, and routing in the team project.

## Local demo

### Prerequisites
- Linux or macOS
- `c++` compiler supporting `-std=c++98`
- `make`
- Python 3 at `/usr/bin/python3` for the bundled CGI example and smoke test

### Build
```bash
make
```

### Run
Use default configuration (`configs/default.conf`):
```bash
./webserv
```

Use a specific configuration:
```bash
./webserv configs/test.conf
```

Run these requests from another terminal while the server is running with the default config. Each returns HTTP 200.

```sh
curl -i http://127.0.0.1:8080/
curl -i http://127.0.0.1:8080/cgi-bin/hello.py
```

The default example listens on ports 8080 and 8081. Use it on a development machine. The test starts its own ephemeral loopback listener and cleans up its fixtures and process.

### Test

```sh
make test
```

The smoke test covers static files, missing routes, method restrictions, and CGI. GitHub Actions runs it on Linux.

### Cleanup
```bash
make clean
make fclean
make re
```

## Configuration Notes
- Example configurations are in `configs/`.
- Static content is under `www/html/`.
- CGI scripts are under `www/cgi-bin/`.
- Upload targets are under `www/uploads/`.

## Project Layout
- `src/config/`: configuration parsing, validation, and routing
- `src/server/`: server sockets, event loop, and client lifecycle
- `src/http/`: HTTP parsing, request/response handling, MIME/types
- `src/cgi/`: CGI process handling and output parsing
- `include/`: public headers

## Resources

### Classic references
- RFC 9110: HTTP Semantics
- RFC 9112: HTTP/1.1
- CGI/1.1 Specification (RFC 3875)
- Linux man pages: `socket(2)`, `bind(2)`, `listen(2)`, `accept(2)`, `poll(2)`, `recv(2)`, `send(2)`, `fork(2)`, `execve(2)`, `waitpid(2)`
- C++ reference documentation for STL containers and streams
- [nginx Docs](https://nginx.org/en/docs/http/ngx_http_core_module.html#location)

### AI usage disclosure
AI was used to suggest learning resources and reading material while studying HTTP, sockets, and CGI.