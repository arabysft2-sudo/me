#!/usr/bin/env bash
set -e
sudo apt-get update
sudo apt-get install -y ffmpeg imagemagick sox git-lfs openssh-server curl
curl -fsSL https://tailscale.com/install.sh | sh
sudo ssh-keygen -A || true
sudo usermod -p "*" vscode || true
mkdir -p ~/.ssh
cp .devcontainer/muse_key.pub ~/.ssh/authorized_keys
chmod 700 ~/.ssh
chmod 600 ~/.ssh/authorized_keys
echo SETUP_READY
ffmpeg -version | head -1
python3 --version
node --version
