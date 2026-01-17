/**
 * 智能旅行助手主程序
 *
 * 功能描述：
 * 1. 初始化 LLM 客户端和工具
 * 2. 接收用户输入并维护对话历史
 * 3. 循环调用 LLM 思考并执行工具调用
 * 4. 解析工具返回结果并输出最终答案
 */

import * as readline from 'readline';
import * as fs from 'node:fs';
import * as path from 'node:path';

import { OpenAICompatibleClient } from './openaiConverterClient';
import { AGENT_SYSTEM_PROMPT } from './prompt';
import { availableTools } from './tools';

/**
 * 创建命令行交互接口
 * 用于控制台输入输出
 */
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

// ========================================
// 1. 配置 LLM 客户端
// ========================================

const API_KEY = 'YOUR_API_KEY';
const BASE_URL = 'YOUR_BASE_URL';
const MODEL_ID = 'YOUR_MODEL_ID';

/**
 * 设置 Tavily API 密钥到环境变量
 * 用于后续搜索功能调用
 */
process.env.TAVILY_API_KEY = 'YOUR_TAVILY_API_KEY';

/**
 * 初始化 OpenAI 兼容客户端
 * @param model - 模型名称
 * @param apiKey - API 密钥
 * @param baseUrl - API 基础地址
 */
const llm = new OpenAICompatibleClient({
    model: MODEL_ID,
    apiKey: API_KEY,
    baseUrl: BASE_URL
});

// ========================================
// 2. 初始化对话
// ========================================

/**
 * 用户初始请求
 * 询问北京天气并推荐旅游景点
 */
const userPrompt =
    '你好，请帮我查询一下今天北京的天气，然后根据天气推荐一个合适的旅游景点。';

/**
 * 对话历史记录
 * 存储用户请求、模型思考和工具观察结果
 */
const promptHistory: string[] = [`用户请求: ${userPrompt}`];

/**
 * 打印用户输入信息
 * 使用分隔线美化输出格式
 */
console.log(`用户输入: ${userPrompt}\n` + '='.repeat(40));

// ========================================
// 3. 主循环
// ========================================

/**
 * 运行主循环
 *
 * 循环逻辑：
 * 1. 构建完整 Prompt（包含历史对话）
 * 2. 调用 LLM 生成思考和行动
 * 3. 解析 Action 并执行对应工具
 * 4. 收集工具返回的 Observation
 * 5. 判断是否完成任务（finish 指令）
 */
async function runMainLoop(): Promise<void> {
    // 定义最大循环次数为 5，防止无限循环导致程序卡死
    for (let i = 0; i < 5; i++) {
        // 打印当前循环次数，便于追踪程序执行进度
        console.log(`--- 循环 ${i + 1} ---\n`);

        // 将历史对话记录用换行符连接，构造完整的 Prompt
        const fullPrompt = promptHistory.join('\n');

        // 调用 LLM 生成思考和行动，传入完整 Prompt 和系统提示词
        const llmOutput = await llm.generate(fullPrompt, AGENT_SYSTEM_PROMPT);

        // 打印模型原始输出，便于调试和观察
        console.log(`模型输出:\n${llmOutput}\n`);

        // 将模型输出加入历史记录，供下一次迭代使用
        promptHistory.push(llmOutput);

        // 使用正则表达式从模型输出中提取 Action 部分
        // /Action: (.*)/s 匹配 "Action:" 后面的所有内容，包括换行符
        const actionMatch = llmOutput.match(/Action: (.*)/s);

        // 如果没有找到 Action，输出错误信息并跳出循环
        if (!actionMatch) {
            console.log('解析错误:模型输出中未找到 Action。');
            break;
        }

        // 提取 Action 内容并去除首尾空白字符
        const actionStr = actionMatch[1].trim();

        // 判断是否为任务完成指令
        if (actionStr.startsWith('finish')) {
            // 使用正则表达式提取 finish 指令中的 answer 参数
            // 格式：finish(answer="xxx")
            const finalAnswerMatch = actionStr.match(
                /finish\(answer="([^"]*)"\)/
            );

            // 如果成功提取到最终答案，打印并退出循环
            if (finalAnswerMatch) {
                const finalAnswer = finalAnswerMatch[1];
                console.log(`任务完成，最终答案: ${finalAnswer}`);
            }
            break;
        }

        // 提取工具名称：匹配函数名（字母数字下划线组成的标识符）
        const toolNameMatch = actionStr.match(/(\w+)\(/);
        // 提取参数部分：匹配括号内的所有内容
        const argsMatch = actionStr.match(/\((.*)\)/);

        // 如果无法提取工具名称或参数，输出错误并跳出循环
        if (!toolNameMatch || !argsMatch) {
            console.log('解析错误:无法提取工具名称或参数。');
            break;
        }

        // 从正则匹配结果中提取工具名称（如 "get_weather"）
        const toolName = toolNameMatch[1];
        // 提取参数字符串（如 'city="北京"'）
        const argsStr = argsMatch[1];
        // 初始化参数字典，用于存储解析后的键值对
        const kwargs: Record<string, string> = {};

        // 使用正则表达式解析参数键值对
        // 格式：argName="argValue"
        const argMatches = argsStr.matchAll(/(\w+)="([^"]*)"/g);

        // 遍历所有匹配结果，将参数存入 kwargs 字典
        for (const match of argMatches) {
            // match[1] 是参数名，match[2] 是参数值
            kwargs[match[1]] = match[2];
        }

        // 定义观察结果变量，用于存储工具执行后的返回信息
        let observation: string;

        // 检查调用的工具是否在可用工具列表中
        if (toolName in availableTools) {
            // 从工具注册表中获取对应函数并执行，传入参数字典
            observation = await availableTools[toolName](kwargs);
        } else {
            // 如果工具未定义，返回错误信息
            observation = `错误:未定义的工具 '${toolName}'`;
        }

        // 将观察结果格式化为标准输出格式
        const observationStr = `Observation: ${observation}`;

        // 打印观察结果，使用分隔线美化输出格式
        console.log(`${observationStr}\n` + '='.repeat(40));

        // 将观察结果加入历史记录，供下一次迭代使用
        promptHistory.push(observationStr);
    }

    // 循环结束后，关闭命令行交互接口
    rl.close();
}

// 启动程序入口，执行主循环
runMainLoop();
