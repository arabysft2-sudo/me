#!/usr/bin/env bash
# Same render test Muse ran on her own machine: 15s of 1080p30, libx264 medium.
set -e
{
echo "CPU: $(grep -m1 "model name" /proc/cpuinfo | cut -d: -f2)"
echo "Cores: $(nproc)"
free -h | head -2
python3 -c "
import subprocess, time
t=time.time()
subprocess.run(["ffmpeg","-y","-v","error","-f","lavfi","-i","testsrc2=size=1920x1080:rate=30:duration=15","-c:v","libx264","-preset","medium","-crf","23","-pix_fmt","yuv420p","/tmp/bench.mp4"],check=True)
print(f"ELAPSED: {time.time()-t:.1f}s")
"
} | tee BENCHMARK_RESULTS.txt
