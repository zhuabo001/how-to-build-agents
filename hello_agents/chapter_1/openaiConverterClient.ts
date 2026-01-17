/**
 * OpenAI 兼容客户端
 *
 * 功能描述：
 * - 提供调用任何兼容 OpenAI 接口的 LLM 服务的能力
 * - 支持自定义 baseUrl，可对接各类 OpenAI 兼容 API
 */

// ========================================
// 类型定义
// ========================================

/**
 * 聊天完成消息结构
 * @property role - 消息角色（system/user/assistant）
 * @property content - 消息内容
 */
interface ChatCompletionMessage {
  role: string;
  content: string;
}

/**
 * 聊天完成选择项结构
 * @property message - 包含模型回复内容的消息对象
 */
interface ChatCompletionChoice {
  message: {
    content: string;
  };
}

/**
 * 聊天完成响应结构
 * @property choices - 选择项数组，通常只有一个
 */
interface ChatCompletionResponse {
  choices: ChatCompletionChoice[];
}

/**
 * OpenAI 客户端配置
 * @property model - 模型名称
 * @property apiKey - API 密钥
 * @property baseUrl - API 基础地址
 */
interface OpenAIClientConfig {
  model: string;
  apiKey: string;
  baseUrl: string;
}

// ========================================
// 客户端类实现
// ========================================

/**
 * OpenAI 兼容客户端类
 *
 * 核心功能：
 * 1. 初始化配置并创建 API 客户端
 * 2. 提供 generate 方法调用 LLM 生成文本
 */
class OpenAICompatibleClient {
  /**
   * 模型名称
   */
  private model: string;

  /**
   * API 密钥
   */
  private apiKey: string;

  /**
   * API 基础地址
   */
  private baseUrl: string;

  /**
   * 构造函数
   * @param config - 客户端配置对象
   */
  constructor(config: OpenAIClientConfig) {
    this.model = config.model;
    this.apiKey = config.apiKey;
    this.baseUrl = config.baseUrl;
  }

  /**
   * 调用 Chat Completions API
   *
   * @param messages - 消息数组，包含 system 和 user 消息
   * @returns API 响应数据
   * @throws API 请求失败时抛出错误
   */
  private async callChatCompletions(
    messages: ChatCompletionMessage[]
  ): Promise<ChatCompletionResponse> {
    // 构建 API 请求地址
    const url = `${this.baseUrl}/chat/completions`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        stream: false,
      }),
    });

    // 检查响应状态，非 2xx 则抛出错误
    if (!response.ok) {
      throw new Error(`API请求失败: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * 生成文本回复
   *
   * @param prompt - 用户提示词
   * @param systemPrompt - 系统提示词
   * @returns 模型生成的文本内容
   */
  async generate(prompt: string, systemPrompt: string): Promise<string> {
    console.log("正在调用大语言模型...");

    try {
      // 构造消息数组
      const messages: ChatCompletionMessage[] = [
        { role: "system", content: systemPrompt },
        { role: "user", content: prompt },
      ];

      // 调用 API 获取回复
      const data = await this.callChatCompletions(messages);
      const answer = data.choices[0].message.content;

      console.log("大语言模型响应成功。");
      return answer;
    } catch (e) {
      // 捕获并处理异常，返回错误信息
      const error = e as Error;
      console.log(`调用LLM API时发生错误: ${error.message}`);
      return "错误:调用语言模型服务时出错。";
    }
  }
}

export { OpenAICompatibleClient };
