#!/bin/bash

# BYBIT 抵押品扫链服务 - 安装脚本

echo "========== BYBIT 抵押品扫链服务安装 =========="

# 检查 Node.js
if ! command -v node &> /dev/null; then
    echo "错误: 未找到 Node.js，请先安装 Node.js (>= 16)"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 16 ]; then
    echo "错误: Node.js 版本过低，需要 >= 16，当前版本: $(node -v)"
    exit 1
fi

echo "✓ Node.js 版本: $(node -v)"

# 检查 npm
if ! command -v npm &> /dev/null; then
    echo "错误: 未找到 npm"
    exit 1
fi

echo "✓ npm 版本: $(npm -v)"

# 安装依赖
echo ""
echo "正在安装依赖..."
npm install

if [ $? -ne 0 ]; then
    echo "错误: 依赖安装失败"
    exit 1
fi

echo "✓ 依赖安装完成"

# 创建 .env 文件
if [ ! -f .env ]; then
    echo ""
    echo "正在创建 .env 文件..."
    if [ -f env.example ]; then
        cp env.example .env
        echo "✓ 已从 env.example 创建 .env 文件"
        echo "⚠ 请编辑 .env 文件，配置正确的参数"
    else
        echo "⚠ 未找到 env.example 文件，请手动创建 .env 文件"
    fi
else
    echo "✓ .env 文件已存在"
fi

# 创建日志目录
if [ ! -d logs ]; then
    mkdir -p logs
    echo "✓ 已创建日志目录: ./logs"
else
    echo "✓ 日志目录已存在"
fi

# 编译 TypeScript
echo ""
echo "正在编译 TypeScript..."
npm run build

if [ $? -ne 0 ]; then
    echo "错误: TypeScript 编译失败"
    exit 1
fi

echo "✓ 编译完成"

echo ""
echo "========== 安装完成 =========="
echo ""
echo "下一步："
echo "1. 编辑 .env 文件，配置正确的参数"
echo "2. 运行 'npm start' 启动服务"
echo "3. 或运行 'npm run dev' 进入开发模式"
echo ""
