# 拾课 · 每周课表 广州南洋理工课表工具

拾课支持 Windows 桌面端和 Android 手机端。手机端以竖屏为主，支持触控切换教学周、逐日查看带日期的课程，并通过应用内学校登录页自动导入课表。

版本变化见 [更新日志](CHANGELOG.md)。

## 启动

需要 Node.js 20 或更高版本。

在 Windows PowerShell 中，先进入项目目录，再调用 `npm.cmd`（可避开 PowerShell 对 `npm.ps1` 的脚本限制）：

```powershell
cd "D:\学习\课表开发"
npm.cmd install
npm.cmd start
```

## Android

项目使用 Capacitor 生成了 Android 原生工程，教务同步使用 Android WebView 完成学校登录，并在个人课表页出现后解析课表。登录和验证码由用户在学校页面输入，应用不会保存密码。

先安装 Android Studio，并通过 SDK Manager 安装 Android SDK Platform 35 和 Android SDK Build Tools。然后在 PowerShell 中运行：

```powershell
cd "D:\学习\课表开发"
npm.cmd install
npm.cmd run build:mobile
npm.cmd run android:open
```

Android Studio 打开工程后，可以连接手机开启 USB 调试并运行，或在 Build 菜单中构建 APK。也可在已配置 Android SDK 的命令行运行 `npm.cmd run android:build`，Debug APK 会生成在 `android\app\build\outputs\apk\debug\`。

如果使用 Chrome 安装网页版，需要将站点部署到 HTTPS 地址；本机 `192.168.1.111` 教务同步需要安装 Android 原生应用，因为浏览器版无法跨站读取登录后的教务页面。

## 导入手机日历

在 Android 版备忘录点击「导入手机日历」。首次使用时允许读取日历，选择要导入的日历和未来 30、90 或 365 天的范围；之后点击同一个按钮即可一键导入。拾课只读取所选日历，不会修改手机日历。

再次导入会跳过未变化的日程，并更新已导入且未被手动修改的备忘。手动修改过的备忘不会被覆盖；从备忘录删除的日程默认不会重新导入，可在「选择日历」中重置这一记录。日历的全天、多日和重复日程会按所选范围导入，备忘日期与时间仍只用于记录，不发送提醒。

此功能依赖 Android 系统日历接口。厂商日历若未把日程提供给系统日历库，拾课就无法读取该部分日程；网页版和 Windows 版不显示导入按钮。

## 快捷链接

Android 版设置页的「快捷链接」提供「拼多多 · 包裹」入口。点击后，拾课会尝试通过 `pinduoduo://com.xunmeng.pinduoduo/mdkd/package` 定向打开包名为 `com.xunmeng.pinduoduo` 的应用。手机未安装拼多多或该版本未注册此链接时，页面会显示提示。

## 同步课表

点击「登录并同步课表」默认直接打开用户提供的 `http://192.168.1.111/kbcx/xskbcx_cxXskbcxIndex.html?gnmkdm=N2151&layout=default`。若学校将页面重定向到登录页，在应用内完成登录和验证码验证，再点击右上角「网页版课表」返回直达页。页面出现 `kbgrid_table_0` 课表表格后，应用会自动提取课程名称、星期、节次、周次、地点和教师，并存到本机。校内 IP 地址需要手机能访问相应校园网络；校园外可在连接设置中填入学校 VPN 网址。

应用仅接受学校教务或学校 VPN 登录地址；不会向其他地址发送登录信息，也不会把密码写入应用数据。登录状态由学校 WebView 的 Cookie 保存，可能在重启后保持登录；需要退出时，请在学校页面使用其退出功能。课表数据存于本机应用存储。

自动提取针对该校正方教务系统当前课表页面结构。若学校改版、要求新的身份验证步骤，或换用不同的教务系统页面结构，请在学校登录窗口完成验证或更新页面结构后再同步。

## 课程日期

设置中的「本学期第 1 周周一日期」用于把教学周换算成日历日期。当前默认值根据用户提供的「第 14 周周一为 2026-11-30」换算得到，即 2026-08-31。每节课卡片会显示该周具体日期；如校历日期不同，可在「连接设置」中修改。
