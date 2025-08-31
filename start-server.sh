#!/bin/bash

# 获取本机IP地址
IP=$(ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -1)

echo "正在启动Web服务器..."
echo "本地访问地址: http://localhost:8000"
echo "局域网访问地址: http://$IP:8000"
echo ""
echo "按 Ctrl+C 停止服务器"
echo ""

# 启动HTTP服务器，绑定到所有网络接口
python3 -m http.server 8000 --bind 0.0.0.0