/**
 * tree-zh — /tree 会话树及分支导航流程汉化
 *
 * 对应 pi 版本：1.7.0。
 * 翻译只作用于显示层；/tree 命令、摘要选项内部值、消息正文和用户数据保持不变。
 * 条目按 entry.type 翻译，工具结果和 custom_message 不做最终字符串猜测。
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const ZH_TEXT: ReadonlyMap<string, string> = new Map([
	["No entries in session", "会话中没有条目"],
	["Already at this point", "已位于所选节点"],
	[
		"Wait for the current compaction or tree navigation to finish before navigating the session tree.",
		"请等待当前压缩或会话树导航完成，然后再导航会话树。",
	],
	["Branch summarization cancelled", "已取消分支摘要"],
	["Navigation cancelled", "已取消导航"],
	["Navigated to selected point", "已导航至所选节点"],
	["Selected entry has no text to copy", "所选条目没有可复制的文本"],
	["Copied selected message to clipboard", "已复制所选消息到剪贴板"],
	["Summarize branch?", "要为离开的分支生成摘要吗？"],
	["No summary", "不生成摘要"],
	["Summarize", "生成摘要"],
	["Summarize with custom prompt", "使用自定义提示生成摘要"],
	["Custom summarization instructions", "自定义摘要说明"],
]);

const ZH_HELP: ReadonlyMap<string, string> = new Map([
	["move", "移动"],
	["page", "翻页"],
	["branch", "分支"],
	["copy", "复制"],
	["label time", "标签时间"],
	["label", "标签"],
	["filters", "过滤器"],
	["cycle", "循环切换"],
]);

const ZH_STATUS_LABELS: ReadonlyMap<string, string> = new Map([
	["[no-tools]", "[隐藏工具]"],
	["[user]", "[仅用户]"],
	["[labeled]", "[仅标签]"],
	["[all]", "[全部]"],
	["[+label time]", "[显示标签时间]"],
]);

const ZH_SELECTOR_HINT: ReadonlyMap<string, string> = new Map([
	["navigate", "导航"],
	["select", "选择"],
	["cancel", "取消"],
]);

const ZH_EDITOR_HINT: ReadonlyMap<string, string> = new Map([
	["external editor", "外部编辑器"],
	["submit", "提交"],
	["newline", "换行"],
	["cancel", "取消"],
]);

const ANSI_CSI_SEGMENT = /(\x1B\[[0-?]*[ -/]*[@-~])/g;

/** 只转换 ANSI CSI 序列之间的普通文本段，转义序列原样保留。 */
export function translateAnsiSegments(text: string, translate: (segment: string) => string): string {
	return text
		.split(ANSI_CSI_SEGMENT)
		.map((part, index) => (index % 2 === 1 ? part : translate(part)))
		.join("");
}

function stripAnsi(text: string): string {
	return text.replace(ANSI_CSI_SEGMENT, "");
}

/** 翻译状态、通知、摘要标题和摘要进度；未命中原样返回。 */
export function translateTreeText(text: string): string {
	const exact = ZH_TEXT.get(text);
	if (exact !== undefined) return exact;
	const progress = text.match(/^Summarizing branch\.\.\. \((.*) to cancel\)$/);
	return progress ? `正在生成分支摘要...（按 ${progress[1]} 取消）` : text;
}

function replaceOnceInSegments(text: string, english: string, chinese: string): string {
	let replaced = false;
	return translateAnsiSegments(text, (segment) => {
		if (replaced || !segment.includes(english)) return segment;
		replaced = true;
		return segment.replace(english, chinese);
	});
}

function hasTextContent(content: unknown): boolean {
	if (typeof content === "string") return content.trim().length > 0;
	if (!Array.isArray(content)) return false;
	return content.some((block) => {
		if (!block || typeof block !== "object" || block.type !== "text") return false;
		return typeof block.text === "string" && block.text.trim().length > 0;
	});
}

/**
 * 按内置 getEntryDisplayText() 的 entry 元数据翻译固定标签。
 * 输入 rendered 仅是一个条目的内容（不含树形前缀），不是整行最终文本。
 * 工具结果、bashExecution 和 custom_message 原样返回，避免误改参数与正文。
 */
export function translateTreeEntryText(entry: any, rendered: string): string {
	if (!entry || typeof entry !== "object") return rendered;
	switch (entry.type) {
		case "message": {
			const message = entry.message;
			if (message?.role === "user") return replaceOnceInSegments(rendered, "user: ", "用户：");
			if (message?.role !== "assistant") return rendered;
			let result = replaceOnceInSegments(rendered, "assistant: ", "助手：");
			if (!hasTextContent(message.content)) {
				if (message.stopReason === "aborted") {
					result = replaceOnceInSegments(result, "(aborted)", "（已中止）");
				} else if (!message.errorMessage) {
					result = replaceOnceInSegments(result, "(no content)", "（无内容）");
				}
			}
			return result;
		}
		case "compaction":
			return replaceOnceInSegments(rendered, "[compaction: ", "[压缩：");
		case "branch_summary":
			return replaceOnceInSegments(rendered, "[branch summary]: ", "[分支摘要]：");
		case "model_change":
			return replaceOnceInSegments(rendered, "[model: ", "[模型：");
		case "thinking_level_change":
			return replaceOnceInSegments(rendered, "[thinking: ", "[思考级别：");
		case "custom":
			return replaceOnceInSegments(rendered, "[custom: ", "[自定义：");
		case "context_edit":
			return replaceOnceInSegments(
				rendered,
				entry.replacement === null ? "[context omit: " : "[context replace: ",
				entry.replacement === null ? "[上下文省略：" : "[上下文替换：",
			);
		case "label": {
			const result = replaceOnceInSegments(rendered, "[label: ", "[标签：");
			return entry.label === undefined ? replaceOnceInSegments(result, "(cleared)", "已清除") : result;
		}
		case "session_info": {
			const result = replaceOnceInSegments(rendered, "[title: ", "[标题：");
			return entry.name ? result : replaceOnceInSegments(result, "empty", "空");
		}
		default:
			return rendered;
	}
}

function replaceHelpLabels(segment: string): string {
	let result = segment;
	for (const [english, chinese] of ZH_HELP) {
		result = result.replace(new RegExp(`\\b${english.replace(" ", "\\s+")}\\b`, "g"), chinese);
	}
	return result;
}

function translateDialogHint(segment: string, labels: ReadonlyMap<string, string>): string {
	let result = segment;
	for (const [english, chinese] of labels) {
		result = result.replace(new RegExp(`\\b${english.replace(" ", "\\s+")}\\b`, "g"), chinese);
	}
	return result;
}

/** 翻译带前后空白的精确文本段。 */
function translateExactSegment(segment: string): string {
	const match = segment.match(/^(\s*)([\s\S]*?)(\s*)$/);
	if (!match?.[2]) return segment;
	const translated = translateTreeText(match[2]);
	return translated === match[2] ? segment : `${match[1]}${translated}${match[3]}`;
}

function translateSummarySelectorText(text: string): string {
	return translateAnsiSegments(text, (segment) =>
		translateDialogHint(translateExactSegment(segment), ZH_SELECTOR_HINT),
	);
}

function translateSummaryEditorText(text: string): string {
	const plain = stripAnsi(text);
	const isTitle = plain.trim() === "Custom summarization instructions";
	const isHint =
		/\bsubmit\b/.test(plain) &&
		/\bnewline\b/.test(plain) &&
		/\bcancel\b/.test(plain) &&
		/\bexternal editor\b/.test(plain);
	if (!isTitle && !isHint) return text;
	return translateAnsiSegments(text, (segment) => {
		const exact = isTitle ? translateExactSegment(segment) : segment;
		return isHint ? translateDialogHint(exact, ZH_EDITOR_HINT) : exact;
	});
}

// ---------------------------------------------------------------------------
// 渲染适配层（Pi 类与布局函数由入口注入，测试无需加载 Pi 包）
// ---------------------------------------------------------------------------

type RenderMethod = (this: any, width: number) => readonly string[];

type RenderPrepare = (instance: any, runtime: TreeRuntime) => void;

interface RenderPatchState {
	original: RenderMethod;
	runtime: TreeRuntime;
	shouldTranslate: (instance: any) => boolean;
	prepare: RenderPrepare;
}

interface RenderPrototype {
	render: RenderMethod;
	__zhForPiTreeRender?: RenderPatchState;
}

interface RenderConstructor {
	prototype: RenderPrototype;
}

interface InteractiveConstructor {
	prototype: object;
}

export interface TreeRuntime {
	treeSelector: RenderConstructor;
	extensionSelector: RenderConstructor;
	extensionEditor: RenderConstructor;
	interactiveMode: InteractiveConstructor;
	truncateToWidth: (text: string, width: number) => string;
	wrapTextWithAnsi: (text: string, width: number) => string[];
	cursorMarker: string;
}

interface TextComponentLike {
	text?: unknown;
	setText?: unknown;
}

function setTranslatedText(component: unknown, translate: (text: string) => string): void {
	const candidate = component as TextComponentLike;
	if (typeof candidate.text !== "string" || typeof candidate.setText !== "function") return;
	const translated = translate(candidate.text);
	if (translated !== candidate.text) {
		(candidate.setText as (text: string) => void).call(component, translated);
	}
}

function translateSelectorTextTree(component: any): void {
	setTranslatedText(component, translateSummarySelectorText);
	if (Array.isArray(component?.children)) {
		for (const child of component.children) translateSelectorTextTree(child);
	}
}

function prepareSummarySelector(selector: any): void {
	// 只改现有 Text；baseTitle/options 仍保留英文供内部控制流使用。
	translateSelectorTextTree(selector);
}

function prepareSummaryEditor(editor: any): void {
	// 仅直接 Text 子组件是标题、提示或状态；editor 子组件中的正文不遍历。
	if (!Array.isArray(editor?.children)) return;
	for (const child of editor.children) setTranslatedText(child, translateSummaryEditorText);
}

function patchTreeHelp(help: any, runtime: TreeRuntime): void {
	if (typeof help?.render !== "function" || help.__zhForPiTreeHelp) return;
	const original = help.render;
	help.__zhForPiTreeHelp = true;
	help.render = function (width: number): readonly string[] {
		// 先让内置在宽画布生成未换行的帮助，再翻译并用同一 ANSI wrap 按实际宽度重排。
		const unwrapped = original.call(this, 10_000);
		try {
			const translated = unwrapped
				.map((line) => translateAnsiSegments(line, replaceHelpLabels).trimEnd())
				.join("\n");
			return runtime.wrapTextWithAnsi(translated, Math.max(1, width));
		} catch {
			return unwrapped.map((line) => runtime.truncateToWidth(line, width));
		}
	};
}

function patchTreeList(treeList: any, runtime: TreeRuntime): void {
	if (!treeList || treeList.__zhForPiTreeList) return;
	if (typeof treeList.getEntryDisplayText === "function") {
		const original = treeList.getEntryDisplayText;
		treeList.getEntryDisplayText = function (node: any, isSelected: boolean): string {
			const rendered = original.call(this, node, isSelected);
			try {
				return translateTreeEntryText(node?.entry, rendered);
			} catch {
				return rendered;
			}
		};
	}
	if (typeof treeList.getStatusLabels === "function") {
		const original = treeList.getStatusLabels;
		treeList.getStatusLabels = function (): string {
			const labels = original.call(this);
			let result = labels;
			for (const [english, chinese] of ZH_STATUS_LABELS) result = result.replaceAll(english, chinese);
			return result;
		};
	}
	if (typeof treeList.render === "function") {
		const original = treeList.render;
		treeList.render = function (width: number): readonly string[] {
			// 仅空状态需要宽画布：避免 No entries found 在内置截断后再匹配。
			if (!Array.isArray(this.filteredNodes) || this.filteredNodes.length > 0) {
				return original.call(this, width);
			}
			const lines = original.call(this, 10_000);
			return lines.map((line) => {
				const translated = stripAnsi(line).trim() === "No entries found"
					? translateAnsiSegments(line, (segment) => segment.replace("No entries found", "未找到条目"))
					: line;
				return runtime.truncateToWidth(translated, width);
			});
		};
	}
	treeList.__zhForPiTreeList = true;
}

function patchSearchLine(searchLine: any, runtime: TreeRuntime): void {
	if (typeof searchLine?.render !== "function" || searchLine.__zhForPiTreeSearchLine) return;
	const original = searchLine.render;
	searchLine.__zhForPiTreeSearchLine = true;
	searchLine.render = function (width: number): readonly string[] {
		if (width <= 0) return original.call(this, width);
		const wideLines = original.call(this, 10_000);
		if (wideLines.length === 0) return wideLines;
		// 只替换整行首个固定标签；查询若恰好也是 Type to search: 必须原样保留。
		const translated = replaceOnceInSegments(wideLines[0], "Type to search:", "输入以搜索：");
		if (!this.focused) return [runtime.truncateToWidth(translated, width)];
		// 复刻内置焦点分支：内容裁到 width-1，再接真实 CURSOR_MARKER 与反色空格。
		const markerIndex = translated.indexOf(runtime.cursorMarker);
		if (markerIndex === -1) return [runtime.truncateToWidth(translated, width)];
		const content = runtime.truncateToWidth(translated.slice(0, markerIndex), Math.max(0, width - 1));
		return [content + translated.slice(markerIndex)];
	};
}

function patchLabelInput(labelInput: any, runtime: TreeRuntime): void {
	if (typeof labelInput?.render !== "function" || labelInput.__zhForPiTreeLabelInput) return;
	const original = labelInput.render;
	labelInput.__zhForPiTreeLabelInput = true;
	labelInput.render = function (width: number): readonly string[] {
		if (width <= 0 || typeof this.input?.render !== "function") return original.call(this, width);
		// 宽画布只用于取得未截断的固定标题/提示；输入框仍按实际宽度渲染以保留光标和滚动。
		const wideLines = original.call(this, 10_000);
		if (wideLines.length < 2) return wideLines.map((line) => runtime.truncateToWidth(line, width));
		const prompt = translateAnsiSegments(wideLines[0], (segment) =>
			segment.replace("Label (empty to remove):", "标签（留空则移除）："),
		);
		const hint = translateAnsiSegments(wideLines[wideLines.length - 1], (segment) =>
			segment.replace(/\bsave\b/g, "保存").replace(/\bcancel\b/g, "取消"),
		);
		const indent = "  ";
		const inputLines = (this.input.render(width - indent.length) as readonly string[]).map((line) =>
			runtime.truncateToWidth(`${indent}${line}`, width),
		);
		return [
			runtime.truncateToWidth(prompt, width),
			...inputLines,
			runtime.truncateToWidth(hint, width),
		];
	};
}

function prepareTreeSelector(selector: any, runtime: TreeRuntime): void {
	if (Array.isArray(selector.children)) {
		for (const child of selector.children) {
			if (stripAnsi(String((child as TextComponentLike).text ?? "")).trim() === "Session Tree") {
				setTranslatedText(child, (text) => translateAnsiSegments(text, (segment) => segment.replace("Session Tree", "会话树")));
			}
			if (child?.constructor?.name === "TreeHelp") patchTreeHelp(child, runtime);
			if (child?.constructor?.name === "SearchLine") patchSearchLine(child, runtime);
		}
	}
	patchTreeList(selector.getTreeList(), runtime);
	if (selector.labelInput) patchLabelInput(selector.labelInput, runtime);
}

/** 幂等包装组件原型：先翻译布局输入，再调用一次原渲染，最后做安全裁剪。 */
function patchRenderPrototype(
	prototype: RenderPrototype,
	runtime: TreeRuntime,
	shouldTranslate: (instance: any) => boolean,
	prepare: RenderPrepare,
): void {
	if (typeof prototype.render !== "function" && !prototype.__zhForPiTreeRender) return;
	const state = prototype.__zhForPiTreeRender ?? { original: prototype.render, runtime, shouldTranslate, prepare };
	state.runtime = runtime;
	state.shouldTranslate = shouldTranslate;
	state.prepare = prepare;
	if (prototype.__zhForPiTreeRender) return;
	prototype.__zhForPiTreeRender = state;
	prototype.render = function (width: number): readonly string[] {
		let target = false;
		try {
			target = state.shouldTranslate(this);
		} catch {
			target = false;
		}
		if (!target) return state.original.call(this, width);
		try {
			state.prepare(this, state.runtime);
		} catch {
			return state.original.call(this, width);
		}
		const lines = state.original.call(this, width);
		try {
			return lines.map((line) => state.runtime.truncateToWidth(line, width));
		} catch {
			return lines;
		}
	};
}

interface InteractiveFlowPrototype {
	showStatus?: (this: any, message: string) => unknown;
	showError?: (this: any, message: string) => unknown;
	showStatusIndicator?: (this: any, indicator: any) => unknown;
	showExtensionEditor?: (this: any, title: string, prefill?: string) => unknown;
	__zhForPiTreeFlow?: { translate: typeof translateTreeText };
}

/** 仅处理本次树错误新增组件的首个 Error 前缀，错误详情不变。 */
function translateLastTreeErrorPrefix(instance: any): void {
	const component = instance.chatContainer?.children?.at(-1) as
		| { render?: RenderMethod; __zhForPiTreeErrorPrefix?: boolean }
		| undefined;
	if (!component || typeof component.render !== "function" || component.__zhForPiTreeErrorPrefix) return;
	const original = component.render;
	component.render = function (width: number): readonly string[] {
		const lines = original.call(this, width);
		if (lines.length === 0) return lines;
		let replaced = false;
		const first = translateAnsiSegments(lines[0], (segment) => {
			if (replaced || !segment.includes("Error: ")) return segment;
			replaced = true;
			return segment.replace("Error: ", "错误：");
		});
		return [first, ...lines.slice(1)];
	};
	component.__zhForPiTreeErrorPrefix = true;
}

/** 包装 /tree 后续流程；精确未命中时仍调用原方法并传原始文本。 */
function patchInteractiveTreeFlow(prototype: object): void {
	const proto = prototype as InteractiveFlowPrototype;
	const existing = proto.__zhForPiTreeFlow;
	if (existing) {
		existing.translate = translateTreeText;
		return;
	}
	const state = { translate: translateTreeText };
	proto.__zhForPiTreeFlow = state;

	if (typeof proto.showStatus === "function") {
		const original = proto.showStatus;
		proto.showStatus = function (message: string): unknown {
			let translated = message;
			try {
				translated = state.translate(message);
			} catch {
				/* 回退英文 */
			}
			return original.call(this, translated);
		};
	}
	if (typeof proto.showError === "function") {
		const original = proto.showError;
		proto.showError = function (message: string): unknown {
			let translated = message;
			try {
				translated = state.translate(message);
			} catch {
				/* 回退英文 */
			}
			const result = original.call(this, translated);
			try {
				if (translated !== message) translateLastTreeErrorPrefix(this);
			} catch {
				/* 保留已显示的内置错误组件 */
			}
			return result;
		};
	}
	if (typeof proto.showStatusIndicator === "function") {
		const original = proto.showStatusIndicator;
		proto.showStatusIndicator = function (indicator: any): unknown {
			try {
				if (
					indicator?.kind === "branchSummary" &&
					typeof indicator.message === "string" &&
					typeof indicator.setMessage === "function"
				) {
					indicator.setMessage(state.translate(indicator.message));
				}
			} catch {
				/* 保留原指示器 */
			}
			return original.call(this, indicator);
		};
	}
	if (typeof proto.showExtensionEditor === "function") {
		const original = proto.showExtensionEditor;
		proto.showExtensionEditor = function (title: string, prefill?: string): unknown {
			const result = original.call(this, title, prefill);
			try {
				if (title === "Custom summarization instructions") {
					const editor = this.editorContainer?.children?.at(-1);
					if (editor) editor.__zhForPiTreeSummaryEditor = true;
				}
			} catch {
				/* 标记失败时保持英文 */
			}
			return result;
		};
	}
}

/** 安装 /tree 显示层汉化；不注册命令，也不改写任何会话数据。 */
export function installTreeZhFeature(_pi: ExtensionAPI, runtime: TreeRuntime): void {
	patchRenderPrototype(runtime.treeSelector.prototype, runtime, () => true, prepareTreeSelector);
	patchRenderPrototype(
		runtime.extensionSelector.prototype,
		runtime,
		(instance) => instance.baseTitle === "Summarize branch?",
		(instance) => prepareSummarySelector(instance),
	);
	patchRenderPrototype(
		runtime.extensionEditor.prototype,
		runtime,
		(instance) => instance.__zhForPiTreeSummaryEditor === true,
		(instance) => prepareSummaryEditor(instance),
	);
	patchInteractiveTreeFlow(runtime.interactiveMode.prototype);
}
