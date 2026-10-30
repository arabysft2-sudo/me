#!/usr/bin/env bash
sudo mkdir -p /var/run/tailscale /var/lib/tailscale /run/sshd
if ! pgrep -x tailscaled >/dev/null 2>&1; then
  sudo nohup tailscaled --tun=userspace-networking --state=/var/lib/tailscale/tailscaled.state --socket=/var/run/tailscale/tailscaled.sock >/tmp/tailscaled.log 2>&1 &
  sleep 3
fi
if [ -n "$TS_AUTHKEY" ]; then
  sudo tailscale up --ssh --hostname=muse-workstation --authkey="$TS_AUTHKEY" || true
else
  echo "TS_AUTHKEY secret not set yet - Tailscale not started"
fi
if ! pgrep -x sshd >/dev/null 2>&1; then
  sudo /usr/sbin/sshd -p 2222 || true
fi
sudo tailscale status || true
