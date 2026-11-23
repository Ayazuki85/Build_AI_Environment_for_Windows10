# zh-for-pi 模型范围提示汉化设计

日期：2026-11-23  
目标版本：pi 1.6.0

## 目标

将启动时的：

```text
Model scope: deepseek-flash, k3.1-pro (Ctrl+P to cycle)
```

汉化为：

```text
模型范围：deepseek-flash, k3.1-pro（按 Ctrl+P 循环切换）
```

实际输出沿用内置的模型 ID、思考级别、列表顺序、颜色及真实键位；仅翻译固定英文文案。普通终端模式与全屏模式都必须生效，且不修改 pi 的 `dist` 文件。

## 现状与约束

- `zh-for-pi/header-zh.ts` 已在 `session_start` 通过 `ctx.ui.setHeader()` 替换启动页眉。
- 普通模式的模型范围提示在 `InteractiveMode.init()` 早期通过 `console.log()` 输出，早于 `session_start`，所以自定义页眉无法拦截。
- 全屏模式通过单独的 `ThemedText` 显示同一提示，也不是自定义页眉的一部分。
- 扩展工厂在创建 `InteractiveMode` 并调用 `init()` 之前加载，因此可在扩展安装阶段包装 `InteractiveMode.prototype.getModelScopeNotice()`，让两种显示路径共用同一翻译层。
- 该方法属于 pi 内部 API，补丁必须特性检测、幂等，并在上游文案变化时安全回退。

## 方案比较

1. **包装 `getModelScopeNotice()`（采用）**：改动集中，同时覆盖普通和全屏模式，保留内置模型及键位逻辑；代价是依赖一个内部方法名。
2. **仅扩展自定义页眉**：使用公开 API，但无法覆盖普通模式的提前输出和全屏独立提示，不满足需求。
3. **包装 `console.log` / `Text.prototype`**：可以拦截显示，但影响面过大，可能误翻译其他输出，不采用。

## 实现设计

在仓库源目录和当前生效的扩展目录中同步修改 `header-zh.ts`：

1. 从 `@earendil-works/pi-coding-agent` 导入运行时类 `InteractiveMode`。
2. 增加纯函数 `translateModelScopeNotice()`：
   - `Model scope: ` → `模型范围：`
   - ` (<键位> to cycle)` → `（按 <键位> 循环切换）`
   - 保留字符串中的 ANSI 样式序列和动态内容。
   - 未匹配的文案原样返回。
3. 在现有 `installHeaderFeature(pi)` 被扩展工厂调用时立即安装原型补丁，而不是等待 `session_start`。
4. 补丁保存原方法，并在原型上记录补丁标记和最新翻译函数：
   - 重复加载或 `/reload` 不重复嵌套包装。
   - `/reload` 后更新翻译函数句柄，已有包装继续调用最新实现。
   - 原方法返回 `undefined` 时保持 `undefined`。
   - 方法不存在时不安装，不影响其他页眉功能。
5. 沿用现有 `installHeaderFeature(pi)` 调用，无需增加新的扩展入口。
6. 更新 README 的启动页眉说明，记录模型范围提示也已覆盖，以及内部方法依赖和重启回滚方式。

不修改模型解析、快捷键绑定、启动设置或 pi 核心文件。

## 数据流

```text
扩展工厂加载
  → installHeaderFeature()
  → 幂等包装 getModelScopeNotice()
  → pi 调用原方法生成带 ANSI 的动态提示
  → 翻译固定英文片段
  → 普通模式 console.log / 全屏模式 ThemedText
```

## 错误处理与回滚

- 翻译仅针对精确英文模板，未命中时保留英文，避免误改模型名称或其他文本。
- 原型方法缺失时跳过补丁，不阻断扩展加载。
- 原型补丁不会因 `/reload` 自动卸载；撤销功能需移除补丁代码并重启 pi。

## 验收

- 普通模式显示 `模型范围：…（按 Ctrl+P 循环切换）`。
- 全屏模式显示同一中文文案。
- 自定义循环切换键位时，提示显示真实键位。
- 无模型范围时仍不显示提示；无循环键位时只显示中文模型范围。
- 带 ANSI 的输入保留样式，未知文本保持不变。
- 多次安装不重复包装，原模型列表及顺序不变。
- TypeScript 可加载，相关测试通过；git diff 不包含 pi `dist` 修改。
