# 🚗 用车抽奖系统 - 部署说明

## 方案一：Zeabur（推荐，中文界面，国内访问快）

1. 打开 https://zeabur.com 点「注册」
2. 可以用 GitHub / Google / 微信扫码登录
3. 注册后点「创建项目」
4. 选择「部署服务」→ 「上传文件」
5. 把 lottery-server 整个文件夹压缩成 zip 上传
6. 系统会自动识别 Node.js，构建命令填：`npm install`
7. 启动命令填：`node server.js`
8. 部署完成后，你会得到两个链接：
   - `xxx.zeabur.app` → 参与者入口
   - `xxx.zeabur.app/admin.html` → 管理后台

## 方案二：Render（免费，老牌稳定）

1. 打开 https://render.com 点「Sign Up」
2. 用 GitHub 登录
3. 点「New +」→「Web Service」
4. 连接 GitHub 仓库或上传代码
5. Build Command: `npm install`
6. Start Command: `node server.js`

## 方案三：本地服务器（内网测试）

```bash
cd lottery-server
npm install
node server.js
# 打开 http://localhost:3000
```

## 数据文件

所有数据保存在 `data.json` 中，不会因为服务器重启而丢失。
