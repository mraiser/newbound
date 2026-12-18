## How it works

Each call is a room. `calls.room` keeps the room's members and the state of each connection. Every 3 seconds the page checks each connection. A change of state goes to the log in `runtime/calls/log`, which is the first place to look when a call fails.
