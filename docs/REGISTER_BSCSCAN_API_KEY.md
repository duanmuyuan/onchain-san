# BSCScan API Key 注册指南

## 快速注册步骤

### 1. 访问注册页面

打开浏览器，访问：**https://bscscan.com/apis**

### 2. 注册账号

1. 点击页面上的 **"Sign Up"** 或 **"Register"** 按钮
2. 填写注册信息：
   - **用户名**（Username）
   - **邮箱地址**（Email）
   - **密码**（Password）
   - 确认密码
3. 完成邮箱验证（检查邮箱中的验证链接）

### 3. 登录账号

1. 使用注册的邮箱和密码登录
2. 访问：https://bscscan.com/myapikey

### 4. 创建 API Key

1. 在 API Keys 页面，点击 **"Add"** 或 **"Create API Key"**
2. 输入 API Key 名称（如：`onchain-scan-service`）
3. 选择 API Key 类型：**Free**（免费版）
4. 点击 **"Create"** 创建

### 5. 复制 API Key

创建成功后，会显示 API Key（类似：`YourApiKeyToken1234567890`）
**重要**：立即复制并保存，页面关闭后可能无法再次查看

### 6. 配置到项目

在项目的 `.env` 文件中添加：

```env
BSCSCAN_API_KEY=your_api_key_here
```

或者直接运行：

```bash
echo "BSCSCAN_API_KEY=your_api_key_here" >> .env
```

### 7. 验证配置

运行诊断工具验证：

```bash
npm run test:diagnose
```

如果看到 "✅ 已设置 BSCScan API Key"，说明配置成功。

## 免费版 API Key 限制

- **速率限制**：5 calls/sec
- **功能**：支持所有基本查询功能
- **适用场景**：个人项目、测试、小规模查询

**对于查询转账记录，免费版通常足够使用。**

## 常见问题

### Q1: 注册需要付费吗？

**A**: 不需要，注册和免费版 API Key 都是免费的。

### Q2: API Key 会过期吗？

**A**: 免费版 API Key 不会过期，可以长期使用。

### Q3: 可以创建多个 API Key 吗？

**A**: 可以，每个账号可以创建多个 API Key，用于不同的项目。

### Q4: API Key 泄露了怎么办？

**A**: 可以在 BSCScan 网站上删除旧的 API Key，然后创建新的。

## 注册链接

- **API Key 管理页面**：https://bscscan.com/myapikey
- **API 文档**：https://docs.bscscan.com/
- **注册页面**：https://bscscan.com/apis

## 注意事项

1. ⚠️ **不要将 API Key 提交到 Git 仓库**
   - 确保 `.env` 文件在 `.gitignore` 中
   - 不要将 API Key 分享给他人

2. ✅ **API Key 使用建议**
   - 每个项目使用独立的 API Key
   - 定期检查 API Key 的使用情况
   - 如果不再使用，及时删除

3. 🔒 **安全提示**
   - API Key 具有访问权限，请妥善保管
   - 如果怀疑泄露，立即删除并创建新的

## 完成注册后

注册并配置 API Key 后，运行：

```bash
# 诊断检查
npm run test:diagnose

# 查询转账记录
npm run test:query
```

应该就能成功查询到两个地址之间的转账记录了！
