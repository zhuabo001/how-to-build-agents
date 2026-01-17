/**
 * 工具函数模块
 *
 * 功能描述：
 * 1. getWeather - 查询城市实时天气
 * 2. getAttraction - 搜索并推荐旅游景点
 * 3. availableTools - 工具注册表，用于动态调用
 */

// ========================================
// 类型定义
// ========================================

/**
 * Tavily 搜索参数
 * @property query - 搜索查询语句
 * @property search_depth - 搜索深度
 * @property include_answer - 是否包含综合回答
 */
interface TavilySearchParams {
  query: string;
  search_depth: string;
  include_answer: boolean;
}

/**
 * Tavily 搜索响应
 * @property answer - 综合回答（如果有）
 * @property results - 搜索结果列表
 */
interface TavilyResponse {
  answer?: string;
  results?: Array<{
    title: string;
    content: string;
  }>;
}

// ========================================
// 工具函数实现
// ========================================

/**
 * 查询城市天气
 *
 * 功能说明：
 * - 调用 wttr.in API 获取实时天气
 * - 返回格式化后的天气描述和温度
 *
 * @param city - 城市名称
 * @returns 格式化的天气信息字符串
 */
async function getWeather(city: string): Promise<string> {
  const url = `https://wttr.in/${city}?format=j1`;

  try {
    // 发起网络请求
    const response = await fetch(url);

    // 检查响应状态
    if (!response.ok) {
      throw new Error(`HTTP错误: ${response.status}`);
    }

    // 解析 JSON 响应
    const data = await response.json();

    // 提取当前天气数据
    const currentCondition = data.current_condition[0];
    const weatherDesc = currentCondition.weatherDesc[0].value;
    const tempC = currentCondition.temp_C;

    // 返回格式化后的天气信息
    return `${city}当前天气:${weatherDesc}，气温${tempC}摄氏度`;
  } catch (e) {
    // 处理网络错误
    const error = e as Error;
    return `错误:查询天气时遇到网络问题 - ${error.message}`;
  }
}

/**
 * 搜索并推荐旅游景点
 *
 * 功能说明：
 * - 使用 Tavily Search API 进行搜索
 * - 根据城市和天气条件推荐合适的景点
 *
 * @param city - 城市名称
 * @param weather - 天气状况
 * @returns 搜索结果或错误信息
 */
async function getAttraction(city: string, weather: string): Promise<string> {
  // 从环境变量读取 API 密钥
  const apiKey = process.env.TAVILY_API_KEY;

  // 检查 API 密钥是否配置
  if (!apiKey) {
    return "错误:未配置TAVILY_API_KEY环境变量。";
  }

  // 构建搜索查询语句
  const query = `'${city}' 在'${weather}'天气下最值得去的旅游景点推荐及理由`;

  try {
    // 调用 Tavily 搜索 API
    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        api_key: apiKey,
        query,
        search_depth: "basic",
        include_answer: true,
      } as TavilySearchParams),
    });

    // 检查响应状态
    if (!response.ok) {
      throw new Error(`Tavily API请求失败: ${response.statusText}`);
    }

    // 解析响应数据
    const data: TavilyResponse = await response.json();

    // 如果有综合回答，直接返回
    if (data.answer) {
      return data.answer;
    }

    // 格式化搜索结果
    const formattedResults: string[] = [];

    if (data.results) {
      for (const result of data.results) {
        formattedResults.push(`- ${result.title}: ${result.content}`);
      }
    }

    // 如果没有结果，返回抱歉提示
    if (formattedResults.length === 0) {
      return "抱歉，没有找到相关的旅游景点推荐。";
    }

    // 返回格式化后的搜索结果
    return "根据搜索，为您找到以下信息:\n" + formattedResults.join("\n");
  } catch (e) {
    // 处理搜索异常
    const error = e as Error;
    return `错误:执行Tavily搜索时出现问题 - ${error.message}`;
  }
}

// ========================================
// 工具注册表
// ========================================

/**
 * 可用工具注册表
 *
 * 结构说明：
 * - key: 工具名称（字符串）
 * - value: 异步函数，接收参数并返回字符串
 *
 * 用于 Agent 动态调用对应工具
 */
const availableTools: Record<
  string,
  (args: Record<string, string>) => Promise<string>
> = {
  // 天气查询工具
  get_weather: async (args) => getWeather(args.city),

  // 景点推荐工具
  get_attraction: async (args) =>
    getAttraction(args.city, args.weather),
};

export { getWeather, getAttraction, availableTools };
