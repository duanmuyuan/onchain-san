#!/bin/bash

# 创建 .env 文件脚本

echo "========== 创建 .env 文件 =========="

# 检查 .env 文件是否已存在
if [ -f .env ]; then
    echo "⚠️  .env 文件已存在"
    read -p "是否覆盖现有文件? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "已取消操作"
        exit 0
    fi
fi

# 从 env.example 创建 .env
if [ -f env.example ]; then
    cp env.example .env
    echo "✅ 已从 env.example 创建 .env 文件"
else
    echo "❌ 未找到 env.example 文件"
    exit 1
fi

# 确保 CRON_SCHEDULE 设置为每天 24:00
sed -i.bak 's/^CRON_SCHEDULE=.*/CRON_SCHEDULE=0 0 * * */' .env
rm -f .env.bak

echo "✅ .env 文件已创建，定时任务设置为每天 24:00 执行"
echo ""
echo "请编辑 .env 文件，配置以下必需参数："
echo "  - API_TOKEN"
echo "  - BYBIT_FINANCE_ADDRESS"
echo ""
