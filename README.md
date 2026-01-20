# 吃饭大转盘（网页版）

纯前端静态网页：可编辑选项、保存到浏览器本地、支持导入/导出 JSON 备份；适合用 GitHub Pages 托管，随时打开。

## 使用

- 打开 `index.html`
- 右侧「编辑选项」：每行一个选项，点「保存」
- 左侧点「开始转」或「直接随机」
- 「导出 JSON / 导入 JSON」用于备份与迁移（换电脑也能用）

## 本地打开（两种方式）

**方式 A：直接双击打开**
- 直接双击 `index.html` 用浏览器打开即可（大多数浏览器可用）

**方式 B：启动本地静态服务器（更稳）**

如果你电脑装了 Python：
- 在本文件夹打开终端，运行：`python -m http.server 8000`
- 浏览器打开：`http://localhost:8000/`

## 托管到 GitHub Pages（最简单：网页上传）

1. 注册/登录 GitHub：https://github.com/
2. 右上角 `+` → `New repository`
3. 填：
   - `Repository name`：建议英文，比如 `meal-wheel`
   - `Public`（公开，Pages 才方便）
   - 点 `Create repository`
4. 进入仓库页面 → `Add file` → `Upload files`
5. 把本项目里的这几个文件拖进去上传：
   - `index.html`
   - `styles.css`
   - `app.js`
   - `README.md`
6. 上传后点 `Commit changes`
7. 开启 Pages：
   - 进仓库 `Settings` → 左侧 `Pages`
   - `Build and deployment` 里选择：
     - `Source`: `Deploy from a branch`
     - `Branch`: `main` / `(root)`
   - 点 `Save`
8. 等 10~60 秒，Pages 会给你一个链接，通常长这样：
   - `https://你的用户名.github.io/你的仓库名/`

## 托管到 GitHub Pages（可选：用 Git 推送）

如果你安装了 Git（并且会用命令行），在本文件夹运行：

```bash
git init
git add .
git commit -m "init"
git branch -M main
git remote add origin https://github.com/你的用户名/你的仓库名.git
git push -u origin main
```

然后按上面的「开启 Pages」步骤设置即可。

## 数据说明

- 选项和历史会保存在浏览器本地（`localStorage`）
- 清浏览器数据/换设备会丢，建议用「导出 JSON」备份

## 数字密码（可选）

GitHub Pages 是纯静态托管，不能做“真正的服务器登录”。本项目实现的是前端遮挡式 PIN（更像“防误点/防路人看”，不是强安全）。

- 默认密码：`1208`
- 每次重新打开页面都需要输入密码（不会记住解锁状态）
- 修改密码：打开 `app.js`，找到 `PIN_LOCK`，把 `pin: "1208"` 改成你自己的 4~12 位数字，然后重新上传/推送到 GitHub
