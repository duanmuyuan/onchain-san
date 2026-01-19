# 日志文件说明

## 日志审计文件

在 `logs/` 目录下，你可能会看到一些以 `.` 开头的 JSON 文件，例如：
- `.780cf74c81a13d6e5e3423100a02e3f2eadedb9a-audit.json`
- `.32624035d868a6c4a8b2f6789ce974247aed7ee4-audit.json`

### 这些文件是什么？

这些是 `winston-daily-rotate-file` 自动生成的**审计文件**，用于：

1. **跟踪日志文件**: 记录所有轮转的日志文件
2. **管理保留策略**: 跟踪哪些日志文件应该保留，哪些应该删除
3. **文件完整性**: 使用 SHA256 哈希验证日志文件的完整性

### 文件结构

```json
{
    "keep": {
        "days": true,        // 按天保留
        "amount": 30         // 保留 30 天
    },
    "auditLog": "logs/.xxx-audit.json",  // 审计文件路径
    "files": [
        {
            "date": 1768492307475,        // 文件创建时间戳
            "name": "logs/combined-2026-01-15.log",  // 日志文件名
            "hash": "xxx"                  // SHA256 哈希值
        }
    ],
    "hashType": "sha256"
}
```

### 是否需要处理？

**不需要手动处理**，这些文件是自动管理的：

1. ✅ **可以忽略**: 这些文件应该添加到 `.gitignore`
2. ✅ **自动管理**: `winston-daily-rotate-file` 会自动创建和更新
3. ✅ **可以删除**: 如果删除，会在下次日志轮转时自动重新创建

### 添加到 .gitignore

建议将这些审计文件添加到 `.gitignore`：

```gitignore
# 日志文件
logs/
*.log

# 日志审计文件（winston-daily-rotate-file 生成）
logs/.*-audit.json
```

### 日志文件说明

项目使用 `winston-daily-rotate-file` 进行日志管理：

- **combined-YYYY-MM-DD.log**: 所有级别的日志
- **error-YYYY-MM-DD.log**: 仅错误日志
- **保留策略**: 默认保留 30 天
- **文件大小限制**: 默认每个文件最大 20MB

### 配置位置

日志配置在 `src/utils/logger.ts` 中：

```typescript
new DailyRotateFile({
  filename: path.join(logDir, 'error-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',      // 最大文件大小
  maxFiles: '30d',     // 保留天数
  // ...
})
```

### 清理日志

如果需要手动清理旧日志：

```bash
# 查看日志文件
ls -lh logs/

# 删除旧日志（谨慎操作）
# winston-daily-rotate-file 会自动清理超过保留期的日志
```

### 注意事项

1. **不要手动编辑审计文件**: 这些文件由 winston 自动管理
2. **可以安全删除**: 删除后会在下次日志轮转时重新创建
3. **添加到 .gitignore**: 避免提交到版本控制
