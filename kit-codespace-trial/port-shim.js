// SCAFFOLDING — environment shim written for this trial by Layla's desk. NOT kit content,
// and NOT a kit fix: it works around a Remotion 4.0.290 × this-VM interaction.
// Remotion 4.0.290 probes port availability by CONNECTING to each candidate port on
// several hosts, including the literal host "0.0.0.0" (@remotion/renderer get-port.js:
// a port counts as available only if every connect is refused). This VM's sandbox
// netstack ACCEPTS every TCP connect to 0.0.0.0 (and to the IPv6 wildcard "::"), so
// all 101 candidate ports (3000-3100) test "unavailable" and any render/still dies
// with "Error: No available ports found".
// For a destination address, 0.0.0.0 / "::" mean this host — rewriting outbound
// connects to those wildcards onto the loopbacks (127.0.0.1 / ::1, which correctly
// refuse when nothing listens) makes the probe truthful. Server binds (listen on a
// wildcard) are untouched.
const net = require("net");
const origConnect = net.Socket.prototype.connect;
const rewriteHost = (h) => (h === "0.0.0.0" ? "127.0.0.1" : h === "::" ? "::1" : h);
net.Socket.prototype.connect = function (...args) {
  if (typeof args[0] === "object" && args[0] !== null && typeof args[0].host === "string") {
    args[0] = { ...args[0], host: rewriteHost(args[0].host) };
  } else if (typeof args[0] === "number" && typeof args[1] === "string") {
    args[1] = rewriteHost(args[1]);
  }
  return origConnect.apply(this, args);
};
