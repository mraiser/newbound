## How it works

The engine starts a new session for every call that you begin. The session keeps a record of every peer in that call. Moreover, each record stores the current state of the peer connection. Furthermore, the page checks that state again every few seconds. Additionally, the server logs each change of state in a file. It's important to note that the log helps when something goes wrong. The log helps you find out what went wrong in a call.
