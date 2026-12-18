import { lastCropStates } from '../core/state.js';
import { imageFileInputs } from '../core/config.js';
import { openMduiDialog, closeMduiDialog } from '../ui/modal.js';

let cropSelection = null;
let cropSelectionBox = null;
let cropHandles = [];
let isResizing = false;
let isDragging = false;
let currentHandle = null;
let cropStartX = 0;
let cropStartY = 0;
let cropStartWidth = 0;
let cropStartHeight = 0;
let cropStartLeft = 0;
let cropStartTop = 0;
let currentCropImageFile = null;
let currentCropPreviewId = null;
let currentCropInputId = null;

// 保存每个图片的上一次裁剪状态

// 初始化裁剪功能
// 关闭裁剪模态框并恢复页面滚动
function closeCropModal() {
    const cropModal = document.getElementById('cropModal');
    if (cropModal) {
        closeMduiDialog(cropModal, { remove: false });
    }
    document.body.style.overflow = '';
    document.removeEventListener('touchmove', preventBodyScroll);
}

export function initCropModal() {
    const cropModal = document.getElementById('cropModal');
    const cropModalTitle = document.getElementById('cropModalTitle');
    const cancelCropBtn = document.getElementById('cancelCropBtn');
    const confirmCropBtn = document.getElementById('confirmCropBtn');

    if (cropModalTitle) {
        cropModalTitle.textContent = i18n.t('modal.crop.title', '裁剪图片');
    }

    if (cancelCropBtn) {
        cancelCropBtn.textContent = i18n.t('modal.cancel', '取消');
        cancelCropBtn.addEventListener('click', function() {
            closeCropModal();
        });
    }

    if (confirmCropBtn) {
        confirmCropBtn.textContent = i18n.t('modal.crop.confirm', '确认裁剪');
        confirmCropBtn.addEventListener('click', function() {
            cropImageToCanvas();
        });
    }
}

// 创建裁剪选择框和八个调整手柄
function createCropSelection() {
    const cropContainer = document.querySelector('.crop-container');
    if (!cropContainer) return;

    cropSelectionBox = document.createElement('div');
    cropSelectionBox.className = 'crop-selection';

    cropSelectionBox.addEventListener('mousedown', function(e) {
        if (e.target === cropSelectionBox) {
            startDrag(e);
        }
    });

    cropSelectionBox.addEventListener('touchstart', function(e) {
        if (e.target === cropSelectionBox) {
            e.preventDefault();
            e.stopPropagation();
            startDrag(e);
        }
    }, { passive: false });

    const positions = ['nw', 'n', 'ne', 'w', 'e', 'sw', 's', 'se'];
    cropHandles = [];

    positions.forEach(pos => {
        const handle = document.createElement('div');
        handle.className = 'crop-handle ' + pos;
        handle.dataset.position = pos;

        handle.addEventListener('mousedown', function(e) {
            startResize(e, pos);
        });

        handle.addEventListener('touchstart', function(e) {
            e.preventDefault();
            e.stopPropagation();
            startResize(e, pos);
        }, { passive: false });

        cropSelectionBox.appendChild(handle);
        cropHandles.push(handle);
    });

    cropContainer.appendChild(cropSelectionBox);
}

// 获取事件坐标
function getEventXY(e) {
    if (e.touches && e.touches.length > 0) {
        return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
    return { x: e.clientX, y: e.clientY };
}

// 开始调整大小
function startResize(e, handle) {
    e.preventDefault();
    e.stopPropagation();
    isResizing = true;
    currentHandle = handle;
    
    const pos = getEventXY(e);
    cropStartX = pos.x;
    cropStartY = pos.y;
    
    const rect = cropSelectionBox.getBoundingClientRect();
    cropStartLeft = rect.left;
    cropStartTop = rect.top;
    cropStartWidth = rect.width;
    cropStartHeight = rect.height;

    document.addEventListener('mousemove', doResize);
    document.addEventListener('mouseup', stopResize);
    document.addEventListener('touchmove', doResize, { passive: false });
    document.addEventListener('touchend', stopResize);
}

// 执行调整大小
function doResize(e) {
    if (!isResizing || !cropSelectionBox) return;

    e.preventDefault();
    e.stopPropagation();

    const pos = getEventXY(e);
    const dx = pos.x - cropStartX;
    const dy = pos.y - cropStartY;

    const cropContainer = document.querySelector('.crop-container');
    const containerRect = cropContainer.getBoundingClientRect();
    const imageDisplayRect = getImageDisplayRect();

    if (!imageDisplayRect) return;

    let newLeft = cropStartLeft - containerRect.left;
    let newTop = cropStartTop - containerRect.top;
    let newWidth = cropStartWidth;
    let newHeight = cropStartHeight;

    switch (currentHandle) {
        case 'nw':
            newLeft += dx;
            newTop += dy;
            newWidth -= dx;
            newHeight -= dy;
            break;
        case 'n':
            newTop += dy;
            newHeight -= dy;
            break;
        case 'ne':
            newTop += dy;
            newWidth += dx;
            newHeight -= dy;
            break;
        case 'w':
            newLeft += dx;
            newWidth -= dx;
            break;
        case 'e':
            newWidth += dx;
            break;
        case 'sw':
            newLeft += dx;
            newWidth -= dx;
            newHeight += dy;
            break;
        case 's':
            newHeight += dy;
            break;
        case 'se':
            newWidth += dx;
            newHeight += dy;
            break;
    }

    // 确保不小于最小尺寸
    const minSize = 20;
    if (newWidth < minSize) newWidth = minSize;
    if (newHeight < minSize) newHeight = minSize;

    // 确保在图片显示区域范围内
    const maxLeft = imageDisplayRect.left;
    const maxTop = imageDisplayRect.top;
    const maxWidth = imageDisplayRect.left + imageDisplayRect.width;
    const maxHeight = imageDisplayRect.top + imageDisplayRect.height;

    if (newLeft < maxLeft) newLeft = maxLeft;
    if (newTop < maxTop) newTop = maxTop;
    if (newLeft + newWidth > maxWidth) newWidth = maxWidth - newLeft;
    if (newTop + newHeight > maxHeight) newHeight = maxHeight - newTop;

    cropSelectionBox.style.left = newLeft + 'px';
    cropSelectionBox.style.top = newTop + 'px';
    cropSelectionBox.style.width = newWidth + 'px';
    cropSelectionBox.style.height = newHeight + 'px';
}

// 开始拖动
function startDrag(e) {
    e.preventDefault();
    e.stopPropagation();
    isDragging = true;
    
    const pos = getEventXY(e);
    cropStartX = pos.x;
    cropStartY = pos.y;
    
    const rect = cropSelectionBox.getBoundingClientRect();
    cropStartLeft = rect.left;
    cropStartTop = rect.top;
    cropStartWidth = rect.width;
    cropStartHeight = rect.height;

    document.addEventListener('mousemove', doDrag);
    document.addEventListener('mouseup', stopDrag);
    document.addEventListener('touchmove', doDrag, { passive: false });
    document.addEventListener('touchend', stopDrag);
}

// 执行拖动
function doDrag(e) {
    if (!isDragging || !cropSelectionBox) return;

    e.preventDefault();
    e.stopPropagation();

    const pos = getEventXY(e);
    const dx = pos.x - cropStartX;
    const dy = pos.y - cropStartY;

    const cropContainer = document.querySelector('.crop-container');
    const containerRect = cropContainer.getBoundingClientRect();
    const imageDisplayRect = getImageDisplayRect();

    if (!imageDisplayRect) return;

    let newLeft = cropStartLeft - containerRect.left + dx;
    let newTop = cropStartTop - containerRect.top + dy;

    // 确保在图片显示区域范围内
    const maxLeft = imageDisplayRect.left;
    const maxTop = imageDisplayRect.top;
    const maxRight = imageDisplayRect.left + imageDisplayRect.width - cropStartWidth;
    const maxBottom = imageDisplayRect.top + imageDisplayRect.height - cropStartHeight;

    if (newLeft < maxLeft) newLeft = maxLeft;
    if (newTop < maxTop) newTop = maxTop;
    if (newLeft > maxRight) newLeft = maxRight;
    if (newTop > maxBottom) newTop = maxBottom;

    cropSelectionBox.style.left = newLeft + 'px';
    cropSelectionBox.style.top = newTop + 'px';
}

// 停止拖动
function stopDrag() {
    isDragging = false;
    document.removeEventListener('mousemove', doDrag);
    document.removeEventListener('mouseup', stopDrag);
    document.removeEventListener('touchmove', doDrag);
    document.removeEventListener('touchend', stopDrag);
}

// 停止调整大小
function stopResize() {
    isResizing = false;
    currentHandle = null;
    document.removeEventListener('mousemove', doResize);
    document.removeEventListener('mouseup', stopResize);
    document.removeEventListener('touchmove', doResize);
    document.removeEventListener('touchend', stopResize);
}

// 阻止页面滚动
function preventBodyScroll(e) {
    e.preventDefault();
    e.stopPropagation();
}

// 显示裁剪模态框
export function showCropModal(imageFile, previewId, inputId) {
    const cropModal = document.getElementById('cropModal');
    const cropModalTitle = document.getElementById('cropModalTitle');
    const cropImage = document.getElementById('cropImage');
    const cropContainer = document.querySelector('.crop-container');
    const cancelCropBtn = document.getElementById('cancelCropBtn');
    const confirmCropBtn = document.getElementById('confirmCropBtn');

    if (!cropModal || !cropImage || !cropContainer) return;

    currentCropImageFile = imageFile;
    currentCropPreviewId = previewId;
    currentCropInputId = inputId;

    if (cropModalTitle) {
        cropModalTitle.textContent = i18n.t('modal.crop.title', '裁剪图片');
    }
    if (cancelCropBtn) {
        cancelCropBtn.textContent = i18n.t('modal.cancel', '取消');
    }
    if (confirmCropBtn) {
        confirmCropBtn.textContent = i18n.t('modal.crop.confirm', '确认裁剪');
    }

    const reader = new FileReader();
    reader.onload = function(e) {
        cropImage.src = e.target.result;
        cropImage.onload = function() {
            openMduiDialog(cropModal);

            document.body.style.overflow = 'hidden';
            document.addEventListener('touchmove', preventBodyScroll, { passive: false });

            // 等 MDUI 打开动画完成后再计算裁剪区域
            cropModal.addEventListener('opened', () => {
                setTimeout(() => updateCropSelection(), 100);
            }, { once: true });
        };
    };
    reader.readAsDataURL(imageFile);
}

// 获取图片在容器内的实际显示区域
function getImageDisplayRect() {
    const cropImage = document.getElementById('cropImage');
    const cropContainer = document.querySelector('.crop-container');
    if (!cropImage || !cropContainer) return null;

    const containerRect = cropContainer.getBoundingClientRect();
    const imgRatio = cropImage.naturalWidth / cropImage.naturalHeight;
    const containerRatio = containerRect.width / containerRect.height;

    let displayWidth, displayHeight, displayLeft, displayTop;

    if (imgRatio > containerRatio) {
        // 图片比容器宽，宽度填满
        displayWidth = containerRect.width;
        displayHeight = containerRect.width / imgRatio;
        displayLeft = 0;
        displayTop = (containerRect.height - displayHeight) / 2;
    } else {
        // 图片比容器高，高度填满
        displayHeight = containerRect.height;
        displayWidth = containerRect.height * imgRatio;
        displayTop = 0;
        displayLeft = (containerRect.width - displayWidth) / 2;
    }

    return {
        left: displayLeft,
        top: displayTop,
        width: displayWidth,
        height: displayHeight
    };
}

// 更新裁剪选择框
function updateCropSelection() {
    const cropContainer = document.querySelector('.crop-container');
    const imageDisplayRect = getImageDisplayRect();
    if (!cropContainer || !imageDisplayRect) return;

    if (!cropSelectionBox) {
        createCropSelection();
    }

    const containerRect = cropContainer.getBoundingClientRect();
    let left, top, width, height;

    // 检查是否有保存的裁剪状态
    if (currentCropInputId && lastCropStates[currentCropInputId]) {
        const savedState = lastCropStates[currentCropInputId];
        left = imageDisplayRect.left + savedState.left * imageDisplayRect.width;
        top = imageDisplayRect.top + savedState.top * imageDisplayRect.height;
        width = savedState.width * imageDisplayRect.width;
        height = savedState.height * imageDisplayRect.height;
    } else {
        // 默认选择完整一张图片
        left = imageDisplayRect.left;
        top = imageDisplayRect.top;
        width = imageDisplayRect.width;
        height = imageDisplayRect.height;
    }

    cropSelectionBox.style.left = left + 'px';
    cropSelectionBox.style.top = top + 'px';
    cropSelectionBox.style.width = width + 'px';
    cropSelectionBox.style.height = height + 'px';
    cropSelectionBox.style.display = 'block';
}

// 将裁剪图片到Canvas
function cropImageToCanvas() {
    const cropImage = document.getElementById('cropImage');
    const cropContainer = document.querySelector('.crop-container');
    const imageDisplayRect = getImageDisplayRect();

    if (!cropImage || !cropContainer || !cropSelectionBox || !imageDisplayRect) return;

    const containerRect = cropContainer.getBoundingClientRect();
    const selectionRect = cropSelectionBox.getBoundingClientRect();

    // 保存当前裁剪状态（相对于图片显示区域的位置）
    if (currentCropInputId) {
        lastCropStates[currentCropInputId] = {
            left: (selectionRect.left - containerRect.left - imageDisplayRect.left) / imageDisplayRect.width,
            top: (selectionRect.top - containerRect.top - imageDisplayRect.top) / imageDisplayRect.height,
            width: selectionRect.width / imageDisplayRect.width,
            height: selectionRect.height / imageDisplayRect.height
        };
    }

    // 检查是否选择了完整图片
    const selectionLeftRel = (selectionRect.left - containerRect.left - imageDisplayRect.left) / imageDisplayRect.width;
    const selectionTopRel = (selectionRect.top - containerRect.top - imageDisplayRect.top) / imageDisplayRect.height;
    const selectionWidthRel = selectionRect.width / imageDisplayRect.width;
    const selectionHeightRel = selectionRect.height / imageDisplayRect.height;

    // 如果选择了完整图片，直接使用原始文件
    if (selectionLeftRel <= 0.01 && selectionTopRel <= 0.01 && 
        selectionWidthRel >= 0.99 && selectionHeightRel >= 0.99) {
        updateCroppedImage(currentCropImageFile);
        return;
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    const img = new Image();
    img.onload = function() {
        const cropX = selectionLeftRel * img.width;
        const cropY = selectionTopRel * img.height;
        const cropWidth = selectionWidthRel * img.width;
        const cropHeight = selectionHeightRel * img.height;

        canvas.width = cropWidth;
        canvas.height = cropHeight;
        ctx.drawImage(img, cropX, cropY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);

        canvas.toBlob(function(blob) {
            const croppedFile = new File([blob], currentCropImageFile.name, {
                type: 'image/png',
                lastModified: Date.now()
            });

            updateCroppedImage(croppedFile);
        }, 'image/png');
    };
    img.src = cropImage.src;
}

// 更新裁剪后的图片
function updateCroppedImage(croppedFile) {
    const preview = document.getElementById(currentCropPreviewId);
    const input = document.getElementById(currentCropInputId);

    if (!preview || !input) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const previewUrl = e.target.result;
        if (preview) {
            preview.innerHTML = `<img src="${previewUrl}" style="width: 100%; height: 100%; object-fit: contain;">`;
        }

        const originalName = window.lastValidImageFiles[currentCropInputId]?.name || croppedFile.name;
        
        window.lastValidImageFiles[currentCropInputId] = {
            file: croppedFile,
            name: originalName,
            preview: previewUrl,
            targetName: imageFileInputs.find(info => info.id === currentCropInputId)?.targetName
        };

        const btnText = document.getElementById(`imageBtnText_${currentCropInputId.replace('imageFile_', '')}`);
        if (btnText) {
            btnText.textContent = `${i18n.t('upload.selected_image', '已选择图片：')}${originalName}`;
        }

        closeCropModal();
    };
    reader.readAsDataURL(croppedFile);
}
