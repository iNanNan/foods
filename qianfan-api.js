/**
 * 百度千帆API调用类
 * 用于调用ERNIE-4.5-Turbo-VL模型进行图像和文本分析
 */
const templatePromptSubs = `按如下要求分析前面列出的食物\n1：将食物按类别分类（如：蔬菜、水果、肉类、主食、饮品等）。
2：分析每一类食物的营养价值（例如蛋白质、维生素、矿物质、膳食纤维等）。
3：指出这些食物中可能对身体健康不利的因素（例如高油、高盐、高糖、加工成分等）。
4：输出结果时，按「类别 → 营养价值 → 不利因素」的结构化方式展示。`;

const templatePrompt = `1：识别图片中出现的所有食物，并列出清单。
2：将食物按类别分类（如：蔬菜、水果、肉类、主食、饮品等）。
3：分析每一类食物的营养价值（例如蛋白质、维生素、矿物质、膳食纤维等）。
4：指出这些食物中可能对身体健康不利的因素（例如高油、高盐、高糖、加工成分等）。
5：输出结果时，按「类别 → 营养价值 → 不利因素」的结构化方式展示。`;

class QianfanAPI {
    constructor(baseUrl = 'https://qianfan.baidubce.com/v2/chat/completions') {
        this.apiKey = 'bce-v3/ALTAK-XHecIAE9RBVSc9m29zWS1/8725ca7e95bd1ae1934ae9093db061b8c1c63439';
        this.baseUrl = baseUrl;
        this.model = 'ernie-4.5-turbo-vl-latest';
    }

    /**
     * 调用千帆API进行食物营养分析
     * @param {string} imageUrl - 图片URL
     * @param {string} customPrompt - 自定义提示词，可选
     * @returns {Promise<Object>} API响应结果
     */
    async analyzeFoodNutrition(imageUrl, customPrompt = null) {
        const messages = [{
            role: "user",
            content: [
                {
                    type: "image_url",
                    image_url: {
                        url: imageUrl
                    }
                },
                {
                    type: "text",
                    text: templatePrompt || customPrompt
                }
            ]
        }];

        return await this.callAPI(messages);
    }

    /**
     * 通用API调用方法
     * @param {Array} messages - 消息数组
     * @param {Object} options - 可选参数
     * @returns {Promise<Object>} API响应结果
     */
    async callAPI(messages, options = {}) {
        const requestBody = {
            model: this.model,
            messages: messages,
            temperature: options.temperature || 0.2,
            top_p: options.top_p || 0.8,
            penalty_score: options.penalty_score || 1,
            stop: options.stop || [],
            stream: true,
            enable_thinking: options.enable_thinking || false
        };

        try {
            const response = await fetch(this.baseUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.apiKey}`
                },
                body: JSON.stringify(requestBody)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            // 如果是流式响应，返回response对象供后续处理
            if (options.stream) {
                return {
                    success: true,
                    response: response,
                    isStream: true
                };
            }

            // 非流式响应的处理
            const data = await response.json();
            return {
                success: true,
                data: data,
                content: data.choices?.[0]?.message?.content || '',
                usage: data.usage || {},
                isStream: false
            };
        } catch (error) {
            console.error('千帆API调用失败:', error);
            return {
                success: false,
                error: error.message,
                data: null
            };
        }
    }

    /**
     * 处理流式响应
     * @param {Response} response - fetch响应对象
     * @param {Function} onChunk - 接收到数据块时的回调函数
     * @param {Function} onComplete - 完成时的回调函数
     * @param {Function} onError - 错误时的回调函数
     */
    async handleStreamResponse(response, onChunk, onComplete, onError) {
        try {
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';

            while (true) {
                const { done, value } = await reader.read();
                
                if (done) {
                    break;
                }

                // 解码数据块
                const chunk = decoder.decode(value, { stream: true });
                buffer += chunk;

                // 按行分割数据
                const lines = buffer.split('\n');
                buffer = lines.pop() || ''; // 保留最后一个不完整的行

                for (const line of lines) {
                    const trimmedLine = line.trim();
                    
                    // 跳过空行和注释行
                    if (!trimmedLine || trimmedLine.startsWith(':')) {
                        continue;
                    }

                    // 处理SSE数据
                    if (trimmedLine.startsWith('data: ')) {
                        const data = trimmedLine.slice(6); // 移除 'data: ' 前缀
                        
                        // 检查是否是结束标记
                        if (data === '[DONE]') {
                            onComplete && onComplete();
                            return;
                        }

                        try {
                            const jsonData = JSON.parse(data);
                            const deltaData = jsonData.choices?.[0]?.delta || {};
                            
                            // 处理思维链内容（深度思考模式）
                            const reasoningContent = deltaData.reasoning_content || '';
                            // 处理最终回答内容
                            const content = deltaData.content || '';
                            
                            if (reasoningContent || content) {
                                onChunk && onChunk({
                                    reasoning: reasoningContent,
                                    content: content,
                                    type: reasoningContent ? 'reasoning' : 'content'
                                }, jsonData);
                            }
                        } catch (parseError) {
                            console.warn('解析SSE数据失败:', parseError, 'Data:', data);
                        }
                    }
                }
            }

            onComplete && onComplete();
        } catch (error) {
            console.error('处理流式响应失败:', error);
            onError && onError(error);
        }
    }

    /**
     * 分析单张图片
     * @param {string} imageUrl - 图片URL
     * @returns {Promise<Object>} 分析结果
     */
    async analyzeImage(imageUrl) {
        const messages = [{
            role: "user",
            content: [
                {
                    type: "image_url",
                    image_url: { url: imageUrl }
                },
                {
                    type: "text",
                    text: templatePrompt
                }
            ]
        }];

        return await this.callAPI(messages);
    }

    /**
     * 多轮对话分析
     * @param {Array} conversationHistory - 对话历史
     * @returns {Promise<Object>} 分析结果
     */
    async continueConversation(conversationHistory) {
        return await this.callAPI(conversationHistory);
    }

    /**
     * 将本地图片文件转换为Base64 URL
     * @param {File} file - 图片文件
     * @returns {Promise<string>} Base64格式的图片URL
     */
    async fileToBase64Url(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    /**
     * 批量分析多张图片
     * @param {Array} imageUrls - 图片URL数组
     * @param {string} prompt - 分析提示词
     * @returns {Promise<Array>} 分析结果数组
     */
    async batchAnalyzeImages(imageUrls, prompt) {
        const results = [];
        
        for (const imageUrl of imageUrls) {
            try {
                const result = await this.analyzeImage(imageUrl, prompt);
                results.push({
                    imageUrl,
                    result
                });
                
                // 添加延迟避免API限流
                await this.delay(1000);
            } catch (error) {
                results.push({
                    imageUrl,
                    result: {
                        success: false,
                        error: error.message
                    }
                });
            }
        }
        
        return results;
    }

    /**
     * 延迟函数
     * @param {number} ms - 延迟毫秒数
     * @returns {Promise}
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * 验证API密钥是否有效
     * @returns {Promise<boolean>} 验证结果
     */
    async validateApiKey() {
        const testMessages = [{
            role: "user",
            content: [{
                type: "text",
                text: "测试连接"
            }]
        }];

        const result = await this.callAPI(testMessages);
        return result.success;
    }
}

// 使用示例和工具函数
class QianfanAPIHelper {
    /**
     * 创建API实例的工厂方法
     * @param {string} apiKey - API密钥
     * @returns {QianfanAPI} API实例
     */
    static createInstance(apiKey) {
        return new QianfanAPI(apiKey);
    }

    /**
     * 格式化营养分析结果
     * @param {string} content - API返回的内容
     * @returns {Object} 格式化后的结果
     */
    static formatNutritionAnalysis(content) {
        const sections = content.split('###').filter(section => section.trim());
        const result = {
            foodList: [],
            categories: {},
            summary: '',
            healthTips: []
        };

        sections.forEach(section => {
            const lines = section.trim().split('\n');
            const title = lines[0].trim();
            
            if (title.includes('食物') && title.includes('清单')) {
                // 提取食物清单
                result.foodList = lines.slice(1)
                    .filter(line => line.includes('-') || line.includes('：'))
                    .map(line => line.replace(/^[-*]\s*/, '').trim());
            } else if (title.includes('类')) {
                // 提取分类信息
                const categoryName = title.replace(/[*#\s]/g, '');
                result.categories[categoryName] = {
                    nutrition: [],
                    risks: []
                };
                
                let currentSection = '';
                lines.slice(1).forEach(line => {
                    if (line.includes('营养价值')) {
                        currentSection = 'nutrition';
                    } else if (line.includes('不利因素')) {
                        currentSection = 'risks';
                    } else if (line.trim() && currentSection) {
                        const cleanLine = line.replace(/^[-*]\s*/, '').trim();
                        if (cleanLine) {
                            result.categories[categoryName][currentSection].push(cleanLine);
                        }
                    }
                });
            } else if (title.includes('建议') || title.includes('总结')) {
                // 提取健康建议
                result.healthTips = lines.slice(1)
                    .filter(line => line.includes('-') || line.includes('：'))
                    .map(line => line.replace(/^[-*]\s*/, '').trim());
            }
        });

        return result;
    }

    /**
     * 生成营养分析报告HTML
     * @param {Object} analysisResult - 分析结果
     * @returns {string} HTML格式的报告
     */
    static generateNutritionReportHTML(analysisResult) {
        let html = '<div class="nutrition-report">';
        
        if (analysisResult.foodList.length > 0) {
            html += '<div class="food-list"><h4>识别的食物：</h4><ul>';
            analysisResult.foodList.forEach(food => {
                html += `<li>${food}</li>`;
            });
            html += '</ul></div>';
        }

        Object.keys(analysisResult.categories).forEach(category => {
            const data = analysisResult.categories[category];
            html += `<div class="category-section">
                <h4>${category}</h4>
                <div class="nutrition-section">
                    <h5>营养价值：</h5>
                    <ul>${data.nutrition.map(item => `<li>${item}</li>`).join('')}</ul>
                </div>
                <div class="risks-section">
                    <h5>注意事项：</h5>
                    <ul>${data.risks.map(item => `<li>${item}</li>`).join('')}</ul>
                </div>
            </div>`;
        });

        if (analysisResult.healthTips.length > 0) {
            html += '<div class="health-tips"><h4>健康建议：</h4><ul>';
            analysisResult.healthTips.forEach(tip => {
                html += `<li>${tip}</li>`;
            });
            html += '</ul></div>';
        }

        html += '</div>';
        return html;
    }
}

// 导出类供其他模块使用
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { QianfanAPI, QianfanAPIHelper };
} else {
    window.QianfanAPI = QianfanAPI;
    window.QianfanAPIHelper = QianfanAPIHelper;
}