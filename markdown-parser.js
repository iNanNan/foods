/**
 * 简单的Markdown解析器
 * 支持常见的Markdown语法
 */
class MarkdownParser {
    constructor() {
        this.rules = [
            // 标题
            { pattern: /^### (.*$)/gm, replacement: '<h3>$1</h3>' },
            { pattern: /^## (.*$)/gm, replacement: '<h2>$1</h2>' },
            { pattern: /^# (.*$)/gm, replacement: '<h1>$1</h1>' },
            
            // 粗体和斜体
            { pattern: /\*\*(.*?)\*\*/g, replacement: '<strong>$1</strong>' },
            { pattern: /\*(.*?)\*/g, replacement: '<em>$1</em>' },
            
            // 代码块
            { pattern: /```([\s\S]*?)```/g, replacement: '<pre><code>$1</code></pre>' },
            { pattern: /`([^`]+)`/g, replacement: '<code>$1</code>' },
            
            // 列表
            { pattern: /^\- (.*$)/gm, replacement: '<li>$1</li>' },
            { pattern: /^\* (.*$)/gm, replacement: '<li>$1</li>' },
            
            // 链接
            { pattern: /\[([^\]]+)\]\(([^)]+)\)/g, replacement: '<a href="$2" target="_blank">$1</a>' },
            
            // 换行
            { pattern: /\n\n/g, replacement: '</p><p>' },
            { pattern: /\n/g, replacement: '<br>' }
        ];
    }
    
    parse(markdown) {
        let html = markdown;
        
        // 应用所有规则
        this.rules.forEach(rule => {
            html = html.replace(rule.pattern, rule.replacement);
        });
        
        // 处理列表
        html = html.replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>');
        html = html.replace(/<\/ul>\s*<ul>/g, '');
        
        // 包装段落
        if (!html.includes('<h1>') && !html.includes('<h2>') && !html.includes('<h3>')) {
            html = '<p>' + html + '</p>';
        }
        
        return html;
    }
    
    // 流式解析 - 逐字符添加内容
    parseStreaming(markdown, callback, speed = 30) {
        const finalHtml = this.parse(markdown);
        let currentIndex = 0;
        let currentHtml = '';
        
        const addChar = () => {
            if (currentIndex < finalHtml.length) {
                currentHtml += finalHtml[currentIndex];
                callback(currentHtml);
                currentIndex++;
                setTimeout(addChar, speed);
            }
        };
        
        addChar();
    }
}

// 导出类
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MarkdownParser;
} else {
    window.MarkdownParser = MarkdownParser;
}