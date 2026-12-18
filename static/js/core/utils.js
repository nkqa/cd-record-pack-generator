export function formatDuration(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
}

// 暴露到全局作用域，供i18n.js使用
window.formatDuration = formatDuration;

// 平滑滚动到指定元素
export function smoothScroll(elementId) {
    // 确保信息折叠面板已展开
    const infoCollapse = document.getElementById('infoCollapse');
    if (infoCollapse) {
        const values = Array.isArray(infoCollapse.value) ? [...infoCollapse.value] : [];
        if (!values.includes('info')) {
            values.push('info');
            infoCollapse.value = values;
        }
    }

    const element = document.getElementById(elementId);
    if (element) {
        // 自定义平滑滚动实现（强制使用，不依赖浏览器支持）
        const targetPosition = element.getBoundingClientRect().top + window.pageYOffset;
        const startPosition = window.pageYOffset;
        const distance = targetPosition - startPosition;
        const duration = 1000; // 滚动持续时间（毫秒）
        let startTime = null;

        function animation(currentTime) {
            if (startTime === null) startTime = currentTime;
            const timeElapsed = currentTime - startTime;
            const run = ease(timeElapsed, startPosition, distance, duration);
            window.scrollTo(0, run);
            if (timeElapsed < duration) requestAnimationFrame(animation);
        }

        // 缓动函数，使滚动更自然
        function ease(t, b, c, d) {
            t /= d / 2;
            if (t < 1) return c / 2 * t * t + b;
            t--;
            return -c / 2 * (t * (t - 2) - 1) + b;
        }

        requestAnimationFrame(animation);
    }
}

// 生成UUID函数
export function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}





// 重置用户数据


// 使用AudioContext检测音频时长
export function getAudioDuration(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = function(e) {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            audioContext.decodeAudioData(e.target.result, function(buffer) {
                resolve(buffer.duration);
                audioContext.close();
            }, function(error) {
                reject(error);
                audioContext.close();
            });
        };
        reader.onerror = function(error) {
            reject(error);
        };
        reader.readAsArrayBuffer(file);
    });
}

// 显示错误模态框
