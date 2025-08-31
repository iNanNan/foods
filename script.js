class MediaInputApp {
    constructor() {
        this.images = [];
        this.currentStream = null;
        this.currentFacingMode = 'environment';
        this.qianfanAPI = null; // 千帆API实例
        
        this.initElements();
        this.bindEvents();
        this.initAPI();
    }
    
    initElements() {
        this.textInput = document.getElementById('textInput');
        this.imageInput = document.getElementById('imageInput');
        this.imagePreview = document.getElementById('imagePreview');
        this.cameraBtn = document.getElementById('cameraBtn');
        this.clearBtn = document.getElementById('clearBtn');
        this.sendBtn = document.getElementById('sendBtn');
        this.thinkingModeCheckbox = document.getElementById('thinkingMode');
        
        // 响应区域元素
        this.responseSection = document.getElementById('responseSection');
        this.responseContent = document.getElementById('responseContent');
        this.aiStatus = document.getElementById('aiStatus');
        this.clearResponseBtn = document.getElementById('clearResponseBtn');
        
        // 初始化Markdown解析器
        this.markdownParser = new MarkdownParser();
        
        // 相机模态框元素
        this.cameraModal = document.getElementById('cameraModal');
        this.cameraVideo = document.getElementById('cameraVideo');
        this.cameraCanvas = document.getElementById('cameraCanvas');
        this.captureBtn = document.getElementById('captureBtn');
        this.switchCameraBtn = document.getElementById('switchCameraBtn');
        this.closeCameraBtn = document.getElementById('closeCameraBtn');
    }
    
    bindEvents() {
        // 文本输入事件
        this.textInput.addEventListener('input', () => {
            this.updatePreview();
            this.updateSendButton();
        });
        
        // 发送按钮事件
        this.sendBtn.addEventListener('click', () => this.handleSend());
        
        // 深度思考模式切换事件
        this.thinkingModeCheckbox.addEventListener('change', () => this.onThinkingModeChange());
        
        // 图片选择事件
        this.imageInput.addEventListener('change', (e) => this.handleImageSelect(e));
        
        // 相机按钮事件
        this.cameraBtn.addEventListener('click', () => this.openCamera());
        
        // 清空按钮事件
        this.clearBtn.addEventListener('click', () => this.clearAll());
        
        // 清除响应按钮事件
        this.clearResponseBtn.addEventListener('click', () => this.clearResponse());
        
        // 相机模态框事件
        this.closeCameraBtn.addEventListener('click', () => this.closeCamera());
        this.captureBtn.addEventListener('click', () => this.capturePhoto());
        this.switchCameraBtn.addEventListener('click', () => this.switchCamera());
        
        // 点击模态框背景关闭
        this.cameraModal.addEventListener('click', (e) => {
            if (e.target === this.cameraModal) {
                this.closeCamera();
            }
        });
        
        // ESC键关闭模态框
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.cameraModal.style.display === 'block') {
                this.closeCamera();
            }
        });
    }
    
    handleImageSelect(event) {
        const files = Array.from(event.target.files);
        
        files.forEach(file => {
            if (file.type.startsWith('image/')) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    this.addImage(e.target.result, file.name);
                };
                reader.readAsDataURL(file);
            }
        });
        
        // 清空input以允许重复选择同一文件
        event.target.value = '';
    }
    
    addImage(src, name) {
        const imageData = {
            id: Date.now() + Math.random(),
            src: src,
            name: name
        };
        
        this.images.push(imageData);
        this.renderImagePreview();
        this.updatePreview();
        this.updateSendButton();
    }
    
    removeImage(id) {
        this.images = this.images.filter(img => img.id !== id);
        this.renderImagePreview();
        this.updatePreview();
        this.updateSendButton();
    }
    
    renderImagePreview() {
        this.imagePreview.innerHTML = '';
        
        this.images.forEach(image => {
            const imageItem = document.createElement('div');
            imageItem.className = 'image-item';
            
            imageItem.innerHTML = `
                <img src="${image.src}" alt="${image.name}" class="image-thumbnail">
                <button class="remove-image" onclick="app.removeImage(${image.id})">&times;</button>
            `;
            
            this.imagePreview.appendChild(imageItem);
        });
    }
    
    async openCamera() {
        try {
            await this.startCamera();
            this.cameraModal.style.display = 'block';
        } catch (error) {
            console.error('无法访问相机:', error);
            alert('无法访问相机，请检查权限设置或使用文件选择功能。');
        }
    }
    
    async startCamera() {
        // 停止当前流
        if (this.currentStream) {
            this.currentStream.getTracks().forEach(track => track.stop());
        }
        
        const constraints = {
            video: {
                facingMode: this.currentFacingMode,
                width: { ideal: 1280 },
                height: { ideal: 720 }
            }
        };
        
        try {
            this.currentStream = await navigator.mediaDevices.getUserMedia(constraints);
            this.cameraVideo.srcObject = this.currentStream;
        } catch (error) {
            // 如果指定的摄像头不可用，尝试使用默认摄像头
            if (error.name === 'OverconstrainedError' || error.name === 'NotFoundError') {
                const fallbackConstraints = { video: true };
                this.currentStream = await navigator.mediaDevices.getUserMedia(fallbackConstraints);
                this.cameraVideo.srcObject = this.currentStream;
            } else {
                throw error;
            }
        }
    }
    
    closeCamera() {
        if (this.currentStream) {
            this.currentStream.getTracks().forEach(track => track.stop());
            this.currentStream = null;
        }
        this.cameraModal.style.display = 'none';
    }
    
    capturePhoto() {
        const canvas = this.cameraCanvas;
        const video = this.cameraVideo;
        const context = canvas.getContext('2d');
        
        // 设置canvas尺寸与视频相同
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        
        // 绘制当前视频帧到canvas
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // 将canvas转换为图片数据
        const imageData = canvas.toDataURL('image/jpeg', 0.8);
        const timestamp = new Date().toLocaleString('zh-CN');
        
        this.addImage(imageData, `拍照_${timestamp}.jpg`);
        this.closeCamera();
    }
    
    async switchCamera() {
        this.currentFacingMode = this.currentFacingMode === 'environment' ? 'user' : 'environment';
        
        try {
            await this.startCamera();
        } catch (error) {
            console.error('切换摄像头失败:', error);
            // 如果切换失败，恢复原来的设置
            this.currentFacingMode = this.currentFacingMode === 'environment' ? 'user' : 'environment';
        }
    }
    
    clearAll() {
        if (confirm('确定要清空所有内容吗？')) {
            this.textInput.value = '';
            this.images = [];
            this.renderImagePreview();
            this.updatePreview();
            this.updateSendButton();
            this.clearResponse();
        }
    }
    
    // 清除响应内容
    clearResponse() {
        this.responseSection.style.display = 'none';
        this.responseContent.innerHTML = '';
        this.aiStatus.textContent = '准备就绪';
    }
    
    updatePreview() {
        // 这个方法现在主要用于更新图片预览
        // 响应内容将在新的响应区域显示
    }
    
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    // 初始化API
    initAPI() {
        this.qianfanAPI = new QianfanAPI();
    }
    
    // 更新发送按钮状态
    updateSendButton() {
        const text = this.textInput.value.trim();
        const hasImages = this.images.length > 0;
        const hasContent = text || hasImages;
        
        this.sendBtn.disabled = !hasContent;
    }
    
    // 深度思考模式切换处理
    onThinkingModeChange() {
        const isEnabled = this.thinkingModeCheckbox.checked;
        const thinkingSection = document.querySelector('.thinking-mode-section');
        
        if (isEnabled) {
            thinkingSection.classList.add('thinking-mode-active');
            console.log('深度思考模式已开启');
        } else {
            thinkingSection.classList.remove('thinking-mode-active');
            console.log('深度思考模式已关闭');
        }
    }
    
    // 显示用户输入内容
    displayUserInput(userInput) {
        const userSection = document.createElement('div');
        userSection.className = 'user-input-section';
        
        let userHtml = `
            <div class="user-header">
                <span class="user-icon">👤</span>
                <span class="user-title">您的输入</span>
            </div>
            <div class="user-content">
        `;
        
        // 显示文本内容
        if (userInput.text) {
            userHtml += `<div class="user-text">${this.escapeHtml(userInput.text)}</div>`;
        }
        
        // 显示图片内容
        if (userInput.images && userInput.images.length > 0) {
            userHtml += '<div class="user-images">';
            userInput.images.forEach(img => {
                userHtml += `<img src="${img.src}" alt="${img.name}" class="user-image" />`;
            });
            userHtml += '</div>';
        }
        
        userHtml += '</div>';
        userSection.innerHTML = userHtml;
        
        // 插入到响应内容的最前面
        this.responseContent.insertBefore(userSection, this.responseContent.firstChild);
    }
    
    // 清空输入内容
    clearInputs() {
        this.textInput.value = '';
        this.images = [];
        this.renderImagePreview();
        this.updateSendButton();
    }
    
    // 显示用户输入内容
    displayUserInput(userInput) {
        const userSection = document.createElement('div');
        userSection.className = 'user-input-section';
        
        let userHtml = `
            <div class="user-header">
                <span class="user-icon">👤</span>
                <span class="user-title">您的输入</span>
            </div>
            <div class="user-content">
        `;
        
        // 显示文本内容
        if (userInput.text) {
            userHtml += `<div class="user-text">${this.escapeHtml(userInput.text)}</div>`;
        }
        
        // 显示图片内容
        if (userInput.images && userInput.images.length > 0) {
            userHtml += '<div class="user-images">';
            userInput.images.forEach(img => {
                userHtml += `<img src="${img.src}" alt="${img.name}" class="user-image" />`;
            });
            userHtml += '</div>';
        }
        
        userHtml += '</div>';
        userSection.innerHTML = userHtml;
        
        // 插入到响应内容的最前面
        this.responseContent.insertBefore(userSection, this.responseContent.firstChild);
    }
    
    // 清空输入内容
    clearInputs() {
        this.textInput.value = '';
        this.images = [];
        this.renderImagePreview();
        this.updateSendButton();
    }
    
    // 处理发送事件
    async handleSend() {
        const text = this.textInput.value.trim();
        const hasImages = this.images.length > 0;
        
        if (!text && !hasImages) {
            alert('请输入文本或上传图片');
            return;
        }
        const inputImage = this.images[0];
        // 保存用户输入内容
        const userInput = {
            text: text,
            images: [...this.images] // 复制图片数组
        };
        
        // 获取深度思考模式状态
        const enableThinking = this.thinkingModeCheckbox.checked;
        
        // 显示响应区域
        this.showResponseSection();
        
        // 显示用户输入内容
        this.displayUserInput(userInput);
        
        // 清空输入内容
        this.clearInputs();
        
        // 禁用发送按钮并显示加载状态
        this.sendBtn.disabled = true;
        this.sendBtn.classList.add('loading');
        const originalHTML = this.sendBtn.innerHTML;
        this.sendBtn.innerHTML = '<div class="loading-spinner"></div>';
        
        // 设置AI状态
        if (enableThinking) {
            this.setAIStatus('深度思考中', true);
        } else {
            this.setAIStatus('正在分析', true);
        }
        
        try {
            const apiOptions = {
                enable_thinking: enableThinking,
                stream: true // 启用流式响应
            };
            const prompts = text ? `${text}\n${templatePromptSubs}` : templatePrompt;
            let messages;
            if (hasImages) {
                // 如果有图片，进行图片分析
                const firstImage = inputImage;
                messages = [{
                    role: "user",
                    content: [
                        {
                            type: "image_url",
                            image_url: { url: firstImage.src }
                        },
                        {
                            type: "text",
                            text: prompts
                        }
                    ]
                }];
            } else {
                // 如果只有文本，进行文本对话
                messages = [{
                    role: "user",
                    content: [{ type: "text", text: prompts }]
                }];
            }
            
            const result = await this.qianfanAPI.callAPI(messages, apiOptions);
            
            if (result.success && result.isStream) {
                this.setAIStatus('回复中', false);
                await this.handleRealStreamResponse(result.response);
                this.setAIStatus('完成', false);
            } else {
                this.setAIStatus('错误', false);
                this.responseContent.innerHTML = `<div class="error-message">分析失败: ${result.error || '未知错误'}</div>`;
            }
        } catch (error) {
            console.error('发送过程出错:', error);
            this.setAIStatus('错误', false);
            this.responseContent.innerHTML = `<div class="error-message">发送失败: ${error.message}</div>`;
        } finally {
            // 恢复发送按钮
            this.sendBtn.classList.remove('loading');
            this.sendBtn.innerHTML = originalHTML;
            this.updateSendButton();
        }
    }
    
    // 显示响应区域
    showResponseSection() {
        this.responseSection.style.display = 'block';
        this.responseContent.innerHTML = '';
    }
    
    // 设置AI状态
    setAIStatus(status, showThinking = false) {
        if (showThinking) {
            this.aiStatus.innerHTML = `
                <span class="thinking-status">
                    ${status}
                    <span class="thinking-dots">
                        <span></span>
                        <span></span>
                        <span></span>
                    </span>
                </span>
            `;
        } else {
            this.aiStatus.textContent = status;
        }
    }
    
    // 处理真正的流式响应
    async handleRealStreamResponse(response) {
        return new Promise((resolve, reject) => {
            let fullReasoningContent = '';
            let fullAnswerContent = '';
            let currentPhase = 'reasoning'; // 'reasoning' 或 'answering'
            
            // 初始化显示区域
            this.responseContent.innerHTML = `
                <div class="thinking-section" style="display: none;">
                    <div class="thinking-header">
                        <span class="thinking-icon">🤔</span>
                        <span class="thinking-title">AI思考过程</span>
                        <button class="thinking-toggle" onclick="this.parentElement.parentElement.querySelector('.thinking-content').style.display = this.parentElement.parentElement.querySelector('.thinking-content').style.display === 'none' ? 'block' : 'none'; this.textContent = this.textContent === '展开' ? '收起' : '展开';">收起</button>
                    </div>
                    <div class="thinking-content" style="display: block;">
                        <span class="streaming-cursor"></span>
                    </div>
                </div>
                <div class="answer-section" style="display: none;">
                    <div class="answer-header">
                        <span class="answer-icon">💡</span>
                        <span class="answer-title">AI回答</span>
                    </div>
                    <div class="answer-content">
                        <span class="streaming-cursor"></span>
                    </div>
                </div>
            `;
            
            const thinkingSection = this.responseContent.querySelector('.thinking-section');
            const thinkingContent = this.responseContent.querySelector('.thinking-content');
            const answerSection = this.responseContent.querySelector('.answer-section');
            const answerContent = this.responseContent.querySelector('.answer-content');
            
            const onChunk = (chunkData) => {
                if (chunkData.type === 'reasoning' && chunkData.reasoning) {
                    // 处理思维链内容
                    fullReasoningContent += chunkData.reasoning;
                    
                    // 显示思考区域
                    thinkingSection.style.display = 'block';
                    this.setAIStatus('深度思考中', true);
                    
                    // 实时显示思考内容
                    const reasoningHtml = this.markdownParser.parse(fullReasoningContent);
                    thinkingContent.innerHTML = reasoningHtml + '<span class="streaming-cursor"></span>';
                    
                } else if (chunkData.type === 'content' && chunkData.content) {
                    // 处理最终回答内容
                    if (currentPhase === 'reasoning') {
                        // 从思考阶段切换到回答阶段
                        currentPhase = 'answering';
                        this.setAIStatus('回复中', false);
                        
                        // 移除思考内容的光标
                        if (fullReasoningContent) {
                            const finalReasoningHtml = this.markdownParser.parse(fullReasoningContent);
                            thinkingContent.innerHTML = finalReasoningHtml;
                        }
                        
                        // 显示回答区域
                        answerSection.style.display = 'block';
                    }
                    
                    fullAnswerContent += chunkData.content;
                    
                    // 实时显示回答内容
                    const answerHtml = this.markdownParser.parse(fullAnswerContent);
                    answerContent.innerHTML = answerHtml + '<span class="streaming-cursor"></span>';
                }
                
                // 自动滚动到底部
                this.responseContent.scrollTop = this.responseContent.scrollHeight;
            };
            
            const onComplete = () => {
                // 移除所有光标，显示最终内容
                if (fullReasoningContent) {
                    const finalReasoningHtml = this.markdownParser.parse(fullReasoningContent);
                    thinkingContent.innerHTML = finalReasoningHtml;
                }
                
                if (fullAnswerContent) {
                    const finalAnswerHtml = this.markdownParser.parse(fullAnswerContent);
                    answerContent.innerHTML = finalAnswerHtml;
                } else if (!fullReasoningContent) {
                    // 如果没有思考内容也没有回答内容，显示简单的光标
                    this.responseContent.innerHTML = '<span class="streaming-cursor"></span>';
                }
                
                this.responseContent.scrollTop = this.responseContent.scrollHeight;
                resolve();
            };
            
            const onError = (error) => {
                console.error('流式响应处理错误:', error);
                this.responseContent.innerHTML = `<div class="error-message">流式响应处理失败: ${error.message}</div>`;
                reject(error);
            };
            
            // 使用API类的流式处理方法
            this.qianfanAPI.handleStreamResponse(response, onChunk, onComplete, onError);
        });

    }

    // 流式显示响应内容（保留作为备用方法）
    async displayStreamingResponse(content) {
        return new Promise((resolve) => {
            this.responseContent.innerHTML = '<div class="streaming-cursor"></div>';
            
            this.markdownParser.parseStreaming(content, (html) => {
                this.responseContent.innerHTML = html + '<span class="streaming-cursor"></span>';
                // 自动滚动到底部
                this.responseContent.scrollTop = this.responseContent.scrollHeight;
            }, 20);
            
            // 计算大概的显示时间
            const estimatedTime = content.length * 20;
            setTimeout(() => {
                // 移除光标
                this.responseContent.innerHTML = this.markdownParser.parse(content);
                resolve();
            }, estimatedTime + 500);
        });
    }
    
    // 批量分析所有图片
    async batchAnalyzeImages() {
        if (!this.qianfanAPI || this.images.length === 0) return;
        
        const imageUrls = this.images.map(img => img.src);
        const results = await this.qianfanAPI.batchAnalyzeImages(imageUrls, 
            '请分析这张图片中的食物营养成分和健康建议');
        
        return results;
    }
}

// 检查浏览器支持
function checkBrowserSupport() {
    const features = {
        fileAPI: !!(window.File && window.FileReader && window.FileList && window.Blob),
        camera: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
    };
    
    if (!features.fileAPI) {
        console.warn('浏览器不支持文件API');
    }
    
    if (!features.camera) {
        console.warn('浏览器不支持相机API');
        // 隐藏相机按钮
        const cameraBtn = document.getElementById('cameraBtn');
        if (cameraBtn) {
            cameraBtn.style.display = 'none';
        }
    }
    
    return features;
}

// 初始化应用
document.addEventListener('DOMContentLoaded', () => {
    checkBrowserSupport();
    window.app = new MediaInputApp();
});

// 处理页面可见性变化，暂停/恢复相机
document.addEventListener('visibilitychange', () => {
    if (document.hidden && window.app && window.app.currentStream) {
        // 页面隐藏时暂停相机
        window.app.closeCamera();
    }
});