# Web Terminal

一个基于浏览器的终端，支持从手机或电脑远程访问，可与本地 Claude Code 共用配置和会话。

## 功能特性

- ✅ **远程访问** - 通过浏览器访问终端
- ✅ **移动端优化** - 手机端功能键（Tab、Esc、Ctrl+C、方向键等）
- ✅ **会话持久化** - 刷新页面不丢失终端会话
- ✅ **Claude Code 集成** - 与本地终端共用工作目录和配置
- ✅ **安全访问** - 密码保护 + 可选 Tailscale VPN

## 快速开始

### 1. 安装依赖

**必需软件：**
- [Node.js](https://nodejs.org/) (LTS 版本)
- [Git for Windows](https://git-scm.com/download/win) (可选，Claude Code 支持)

### 2. 安装项目依赖

```bash
cd web-terminal
npm install
```

### 3. 配置（可选）

**修改密码：**
编辑 `server.js` 第 27 行：
```javascript
const PASSWORD = process.env.PASSWORD || 'admin'; // 改成你的密码
```

**修改工作目录：**
编辑 `server.js` 第 32 行：
```javascript
const WORKING_DIR = process.env.WORKING_DIR || 'E:\\实例'; // 改成你的路径
```

### 4. 启动服务器

```bash
node server.js
```

服务器启动后会显示访问地址。

## 访问方式

### 局域网访问（推荐 - 最流畅）

在同一 WiFi 网络中的设备访问：
```
http://电脑IP:3000
```

例如：`http://192.168.0.106:3000`

**登录密码：** 默认为 `admin`

### 外网访问（可选）

#### 方案1：Tailscale VPN（推荐）

**安装 Tailscale：**
1. 电脑和手机都安装 [Tailscale](https://tailscale.com/download)
2. 使用同一账号登录
3. 访问 Tailscale IP 地址：`http://100.xxx.xxx.xxx:3000`

**优势：**
- 延迟低，类似局域网
- 点对点加密，安全可靠
- 完全免费

#### 方案2：开放防火墙端口

如果你有公网 IP，可以：
1. 在路由器开放端口 3000
2. 配置 DDNS（动态域名）
3. 通过公网地址访问

**注意：** 直接暴露到公网存在安全风险，建议使用 VPN。

## 使用说明

### 底部功能键

移动端底部提供以下快捷键：

- **Tab** - 自动补全
- **Shift+Tab** - 切换模式
- **Esc** - 取消
- **Ctrl+C** - 中断命令
- **← →** - 光标左右移动
- **↑ ↓** - 上下浏览历史
- **/resume** - 恢复 Claude Code 任务

功能键区域支持横向滑动查看更多按钮。

### 终端快捷键

- `Ctrl+C` - 中断当前命令
- `Ctrl+D` - 发送 EOF（退出）
- `Ctrl+L` - 清屏
- `方向键` - 浏览历史命令

## 常见问题

### Q: 手机端看不到底部按钮？

**A:** 硬刷新页面：
- Android Chrome: 菜单 → 刷新
- iOS Safari: 下拉页面刷新

### Q: 更换电脑后如何部署？

**A:**
1. 安装 Node.js
2. 复制整个项目文件夹
3. `npm install`
4. `node server.js`

### Q: 无法访问终端？

**A:** 检查：
1. 服务器是否启动
2. 防火墙是否允许 3000 端口
3. 是否在同一网络（局域网）或 VPN（Tailscale）
4. 浏览器控制台是否有错误

### Q: 提示"Authentication failed"？

**A:**
1. 点击 "Logout" 退出
2. 重新登录

### Q: 会话丢失怎么办？

**A:**
- 会话存储在服务器端 `.terminal-sessions/` 目录
- 刷新页面会自动恢复会话
- 如果终端进程退出，会自动创建新的

## 技术栈

- **后端:** Node.js + Express
- **WebSocket:** Socket.IO
- **终端:** xterm.js
- **伪终端:** node-pty (Git Bash)
- **会话管理:** express-session

## 项目结构

```
web-terminal/
├── server.js          # 主服务器
├── package.json        # 依赖配置
├── public/
│   ├── login.html     # 登录页面
│   └── terminal.html  # 终端页面
└── .terminal-sessions/ # 会话存储目录
```

## 安全建议

1. **使用强密码** - 修改默认密码 `admin`
2. **使用 VPN** - 外网访问建议通过 Tailscale
3. **定期更新** - 及时更新依赖包
4. **备份数据** - 定期备份重要文件

## 许可证

MIT

## 更新日志

- **v1.0** - 初始版本，支持基本的终端访问和移动端功能键
- **v1.1** - 优化移动端体验，简化项目结构，移除隧道依赖
