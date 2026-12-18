export const FFMPEG_CORE_CACHE_NAME = "cdpack_ffmpeg_core_cache_v1";
export const FFMPEG_PREFERRED_CDN_KEY = "cdpack_ffmpeg_preferred_cdn_v1";
export const FFMPEG_CDN_BASES = [
  "https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd",
  "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd",
  "https://unpkg.zhihu.com/@ffmpeg/core@0.12.10/dist/umd",
  "https://unpkg.zhimg.com/@ffmpeg/core@0.12.10/dist/umd",
  "https://cdn.osyb.cn/npm/@ffmpeg/core@0.12.10/dist/umd",
  "https://gcore.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd",
  "https://fastly.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd"
];
export const recordNameMap = {
    'oggFile_11': '11',
    'oggFile_13': '13',
    'oggFile_5': '5',
    'oggFile_blocks': 'blocks',
    'oggFile_cat': 'cat',
    'oggFile_creator': 'creator',
    'oggFile_creator_music_box': 'creator_music_box',
    'oggFile_mall': 'mall',
    'oggFile_mellohi': 'mellohi',
    'oggFile_otherside': 'otherside',
    'oggFile_pigstep_master': 'pigstep',
    'oggFile_precipice': 'precipice',
    'oggFile_relic': 'relic',
    'oggFile_stal': 'stal',
    'oggFile_strad': 'strad',
    'oggFile_wait': 'wait',
    'oggFile_ward': 'ward',
    'oggFile_chirp': 'chirp',
    'oggFile_far': 'far',
    'oggFile_tears': 'tears',
    'oggFile_lava_chicken': 'lava_chicken'
};

// 生成指令
export const fileInputs = [
    { id: 'oggFile_11', btnId: 'fileBtnText_11', targetName: '11.ogg' },
    { id: 'oggFile_13', btnId: 'fileBtnText_13', targetName: '13.ogg' },
    { id: 'oggFile_5', btnId: 'fileBtnText_5', targetName: '5.ogg' },
    { id: 'oggFile_blocks', btnId: 'fileBtnText_blocks', targetName: 'blocks.ogg' },
    { id: 'oggFile_cat', btnId: 'fileBtnText_cat', targetName: 'cat.ogg' },
    { id: 'oggFile_creator', btnId: 'fileBtnText_creator', targetName: 'creator.ogg' },
    { id: 'oggFile_creator_music_box', btnId: 'fileBtnText_creator_music_box', targetName: 'creator_music_box.ogg' },
    { id: 'oggFile_mall', btnId: 'fileBtnText_mall', targetName: 'mall.ogg' },
    { id: 'oggFile_mellohi', btnId: 'fileBtnText_mellohi', targetName: 'mellohi.ogg' },
    { id: 'oggFile_otherside', btnId: 'fileBtnText_otherside', targetName: 'otherside.ogg' },
    { id: 'oggFile_pigstep_master', btnId: 'fileBtnText_pigstep_master', targetName: 'pigstep_master.ogg' },
    { id: 'oggFile_precipice', btnId: 'fileBtnText_precipice', targetName: 'precipice.ogg' },
    { id: 'oggFile_relic', btnId: 'fileBtnText_relic', targetName: 'relic.ogg' },
    { id: 'oggFile_stal', btnId: 'fileBtnText_stal', targetName: 'stal.ogg' },
    { id: 'oggFile_strad', btnId: 'fileBtnText_strad', targetName: 'strad.ogg' },
    { id: 'oggFile_wait', btnId: 'fileBtnText_wait', targetName: 'wait.ogg' },
    { id: 'oggFile_ward', btnId: 'fileBtnText_ward', targetName: 'ward.ogg' },
    { id: 'oggFile_chirp', btnId: 'fileBtnText_chirp', targetName: 'chirp.ogg' },
    { id: 'oggFile_far', btnId: 'fileBtnText_far', targetName: 'far.ogg' },
    { id: 'oggFile_tears', btnId: 'fileBtnText_tears', targetName: 'tears.ogg' },
    { id: 'oggFile_lava_chicken', btnId: 'fileBtnText_lava_chicken', targetName: 'lava_chicken.ogg' }
];

// 处理上传资源包
export const audioDurationLimits = {
    'oggFile_11': 70, // 1:10
    'oggFile_13': 175, // 2:55
    'oggFile_5': 180, // 3:00
    'oggFile_blocks': 340, // 5:40
    'oggFile_cat': 180, // 3:00
    'oggFile_creator': 170, // 2:50
    'oggFile_creator_music_box': 70, // 1:10
    'oggFile_mall': 195, // 3:15
    'oggFile_mellohi': 96, // 1:36
    'oggFile_otherside': 196, // 3:16
    'oggFile_pigstep_master': 148, // 2:28
    'oggFile_precipice': 299, // 4:59
    'oggFile_relic': 219, // 3:39
    'oggFile_stal': 151, // 2:31
    'oggFile_strad': 188, // 3:08
    'oggFile_wait': 238, // 3:58
    'oggFile_ward': 251, // 4:11
    'oggFile_chirp': 185, // 3:05
    'oggFile_far': 170, // 2:50
    'oggFile_tears': 175, // 2:55
    'oggFile_lava_chicken': 135 // 2:15
};

// 暴露到全局作用域，供i18n.js使用
window.audioDurationLimits = audioDurationLimits;

// 保存每个音频文件的上一次成功上传信息
// 保存上一次成功上传的音频文件信息
export const imageFileInputs = [
    { id: 'imageFile_11', btnId: 'imageBtnText_11', previewId: 'imagePreview_11', targetName: 'record_11.png' },
    { id: 'imageFile_13', btnId: 'imageBtnText_13', previewId: 'imagePreview_13', targetName: 'record_13.png' },
    { id: 'imageFile_5', btnId: 'imageBtnText_5', previewId: 'imagePreview_5', targetName: 'record_5.png' },
    { id: 'imageFile_blocks', btnId: 'imageBtnText_blocks', previewId: 'imagePreview_blocks', targetName: 'record_blocks.png' },
    { id: 'imageFile_cat', btnId: 'imageBtnText_cat', previewId: 'imagePreview_cat', targetName: 'record_cat.png' },
    { id: 'imageFile_creator', btnId: 'imageBtnText_creator', previewId: 'imagePreview_creator', targetName: 'music_disc_creator.png' },
    { id: 'imageFile_creator_music_box', btnId: 'imageBtnText_creator_music_box', previewId: 'imagePreview_creator_music_box', targetName: 'music_disc_creator_music_box.png' },
    { id: 'imageFile_mall', btnId: 'imageBtnText_mall', previewId: 'imagePreview_mall', targetName: 'record_mall.png' },
    { id: 'imageFile_mellohi', btnId: 'imageBtnText_mellohi', previewId: 'imagePreview_mellohi', targetName: 'record_mellohi.png' },
    { id: 'imageFile_otherside', btnId: 'imageBtnText_otherside', previewId: 'imagePreview_otherside', targetName: 'record_otherside.png' },
    { id: 'imageFile_pigstep_master', btnId: 'imageBtnText_pigstep_master', previewId: 'imagePreview_pigstep_master', targetName: 'record_pigstep.png' },
    { id: 'imageFile_precipice', btnId: 'imageBtnText_precipice', previewId: 'imagePreview_precipice', targetName: 'music_disc_precipice.png' },
    { id: 'imageFile_relic', btnId: 'imageBtnText_relic', previewId: 'imagePreview_relic', targetName: 'music_disc_relic.png' },
    { id: 'imageFile_stal', btnId: 'imageBtnText_stal', previewId: 'imagePreview_stal', targetName: 'record_stal.png' },
    { id: 'imageFile_strad', btnId: 'imageBtnText_strad', previewId: 'imagePreview_strad', targetName: 'record_strad.png' },
    { id: 'imageFile_wait', btnId: 'imageBtnText_wait', previewId: 'imagePreview_wait', targetName: 'record_wait.png' },
    { id: 'imageFile_ward', btnId: 'imageBtnText_ward', previewId: 'imagePreview_ward', targetName: 'record_ward.png' },
    { id: 'imageFile_chirp', btnId: 'imageBtnText_chirp', previewId: 'imagePreview_chirp', targetName: 'record_chirp.png' },
    { id: 'imageFile_far', btnId: 'imageBtnText_far', previewId: 'imagePreview_far', targetName: 'record_far.png' },
    { id: 'imageFile_tears', btnId: 'imageBtnText_tears', previewId: 'imagePreview_tears', targetName: 'music_disc_tears.png' },
    { id: 'imageFile_lava_chicken', btnId: 'imageBtnText_lava_chicken', previewId: 'imagePreview_lava_chicken', targetName: 'music_disc_lava_chicken.png' }
];

// 保存每个图片文件的上一次成功上传信息
// 保存上一次成功上传的图片文件信息
