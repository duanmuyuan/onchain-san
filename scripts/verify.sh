#!/bin/bash

# 代码验证脚本

echo "========== 代码验证 =========="

# 1. 检查 TypeScript 编译
echo ""
echo "1. 检查 TypeScript 编译..."
npm run build
if [ $? -ne 0 ]; then
    echo "❌ TypeScript 编译失败"
    exit 1
fi
echo "✅ TypeScript 编译成功"

# 2. 检查编译后的文件
echo ""
echo "2. 检查编译后的文件..."
if [ ! -f "dist/index.js" ]; then
    echo "❌ 未找到 dist/index.js"
    exit 1
fi
echo "✅ 编译文件存在"

# 3. 检查关键文件
echo ""
echo "3. 检查关键文件..."
files=(
    "dist/index.js"
    "dist/config/index.js"
    "dist/services/whitelist.service.js"
    "dist/services/bsc-scanner.service.js"
    "dist/services/sol-scanner.service.js"
    "dist/services/scanner.service.js"
    "dist/services/scheduler.service.js"
    "dist/utils/logger.js"
)

for file in "${files[@]}"; do
    if [ ! -f "$file" ]; then
        echo "❌ 未找到: $file"
        exit 1
    fi
done
echo "✅ 所有关键文件存在"

# 4. 检查环境变量文件
echo ""
echo "4. 检查环境变量配置..."
if [ ! -f ".env" ]; then
    echo "⚠️  未找到 .env 文件，将使用默认配置"
    if [ -f "env.example" ]; then
        echo "   提示: 可以复制 env.example 创建 .env 文件"
    fi
else
    echo "✅ .env 文件存在"
fi

# 5. 检查 Node.js 版本
echo ""
echo "5. 检查 Node.js 版本..."
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 16 ]; then
    echo "❌ Node.js 版本过低，需要 >= 16，当前版本: $(node -v)"
    exit 1
fi
echo "✅ Node.js 版本: $(node -v)"

# 6. 语法检查（尝试加载模块）
echo ""
echo "6. 语法检查..."
node -c dist/index.js
if [ $? -ne 0 ]; then
    echo "❌ JavaScript 语法错误"
    exit 1
fi
echo "✅ JavaScript 语法正确"

echo ""
echo "========== 验证完成 =========="
echo ""
echo "✅ 所有检查通过！"
echo ""
echo "下一步："
echo "1. 配置 .env 文件"
echo "2. 运行 'npm start' 启动服务"
echo ""
