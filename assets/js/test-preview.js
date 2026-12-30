/* eslint n/no-unsupported-features/node-builtins: "off" */
/* globals photoboothTools photoboothPreview csrf */
const photoboothPreviewTest = (function () {
    const CameraDisplayMode = {
            INIT: 1,
            BACKGROUND: 2,
            COUNTDOWN: 3,
            TEST: 4
        },
        PreviewMode = {
            NONE: 'none',
            DEVICE: 'device_cam',
            URL: 'url'
        },
        PreviewStyle = {
            FILL: 'fill',
            CONTAIN: 'contain',
            COVER: 'cover',
            NONE: 'none',
            SCALE_DOWN: 'scale-down'
        };

    const api = {},
        previewNone = $('#preview--none'),
        previewIpcam = $('#preview--ipcam'),
        previewVideo = $('#preview--video'),
        previewFramePicture = $('#previewframe--picture'),
        previewFrameCollage = $('#previewframe--collage'),
        buttonStartPreview = $('[data-command="startPreview"]'),
        buttonStopPreview = $('[data-command="stopPreview"]'),
        buttonShowFramePicture = $('[data-command="showPictureFrame"]'),
        buttonShowFrameCollage = $('[data-command="showCollageFrame"]'),
        buttonHideFrame = $('[data-command="hideFrame"]'),
        buttonTakeTestPic = $('[data-command="takeTestPic"]');

    let pid;
    let previewRunning = false;

    api.startPreview = function () {
        photoboothTools.console.log('Starting preview...');
        previewRunning = true;
        $('#photo-loader').empty();
        buttonStartPreview.hide();
        buttonStopPreview.show();
        previewNone.hide();
        if (config.commands.preview) {
            photoboothTools.console.logDev('Running preview cmd (TEST).');
            api.runCmd('start');
        }
        photoboothPreview.startVideo(CameraDisplayMode.TEST);

        if (config.preview.mode === PreviewMode.DEVICE.valueOf()) {
            setTimeout(() => {
                if (!photoboothPreview.stream) {
                    previewRunning = false;
                    buttonStopPreview.hide();
                    buttonStartPreview.show();
                }
            }, 4000);
        }
    };

    api.stopPreview = function (keepalive = false) {
        if (keepalive && !previewRunning) {
            return;
        }
        photoboothTools.console.log('Stopping preview...');
        previewRunning = false;
        buttonStopPreview.hide();
        previewFrameCollage.hide();
        previewFramePicture.hide();
        previewNone.show();
        if (config.commands.preview_kill) {
            if (keepalive) {
                const body = new URLSearchParams();
                body.set('play', 'stop');
                if (pid !== undefined) {
                    body.set('pid', String(pid));
                }
                if (typeof csrf !== 'undefined') {
                    body.set(csrf.key, csrf.token);
                }
                fetch('../api/previewCamera.php', {
                    method: 'POST',
                    body,
                    keepalive: true
                }).catch(() => {
                    photoboothTools.console.log('Failed to stop webcam on page exit!');
                });
            } else {
                api.runCmd('stop');
            }
        }
        photoboothPreview.stopVideo();

        if (!keepalive) {
            buttonStartPreview.show();
        }
    };

    api.takeTestPic = function () {
        $('#photo-loader').empty();
        photoboothTools
            .ajaxWithCsrf({
                url: environment.publicFolders.api + '/capture.php',
                method: 'POST',
                data: {
                    filter: 'None',
                    style: 'photo'
                },
                timeout: 25000
            })
            .done(async (result) => {
                try {
                    previewNone.hide();
                    if (result.error) {
                        photoboothTools.console.logDev('Error while taking picture.');
                    } else {
                        const tempImageUrl = environment.publicFolders.tmp + '/' + result.file;
                        photoboothTools.console.log(tempImageUrl);
                        const loaderImg = $('#photo-loader');
                        const imgElem = document.createElement('img');
                        imgElem.src = tempImageUrl;
                        loaderImg.append(imgElem);
                    }
                } catch (error) {
                    photoboothTools.console.log('callTakePicApi.done: unexpected error:', error);
                }
            })
            .fail(async (xhr, status, result) => {
                try {
                    if (photoboothTools.isCsrfErrorResponse(xhr)) {
                        photoboothTools.handleCsrfMismatch(environment.publicFolders.api + '/capture.php');
                        return;
                    }
                    if (result === null || result === undefined || typeof result === 'string') {
                        result = { error: result || 'Unexpected error: result is null or undefined' };
                    } else if (!result.error) {
                        result.error = 'Unknown error occurred';
                    }
                } catch (error) {
                    photoboothTools.console.log('Unexpected error in .fail block', error);
                }
            });
    };

    api.init = function () {
        previewNone.show();
        previewVideo.hide();
        previewIpcam.hide();
        previewFramePicture.hide();
        previewFrameCollage.hide();
        buttonStopPreview.hide();
        buttonHideFrame.hide();

        if (config.preview.mode !== PreviewMode.NONE.valueOf()) {
            api.startPreview();
        }
    };

    api.runCmd = function (mode) {
        const dataVideo = {
            play: mode,
            pid: pid
        };

        photoboothTools
            .ajaxWithCsrf({
                url: '../api/previewCamera.php',
                method: 'POST',
                dataType: 'json',
                data: dataVideo
            })
            .done(function (result) {
                photoboothTools.console.log(dataVideo.play + ' webcam successfully.');
                pid = result.pid;
            })
            // eslint-disable-next-line no-unused-vars
            .fail(function (xhr, status, result) {
                photoboothTools.console.log('Failed to ' + dataVideo.play + ' webcam!');
            });
    };

    buttonStartPreview.on('click', (event) => {
        event.preventDefault();
        api.startPreview();
    });

    buttonStopPreview.on('click', (event) => {
        event.preventDefault();
        api.stopPreview(false);
    });

    window.addEventListener('pagehide', () => {
        api.stopPreview(true);
    });

    buttonShowFramePicture.on('click', (event) => {
        event.preventDefault();
        photoboothTools.console.log('Showing picture frame over the preview...');
        previewFramePicture.show();
        previewFrameCollage.hide();
        buttonShowFramePicture.hide();
        buttonShowFrameCollage.hide();
        buttonHideFrame.show();
    });

    buttonShowFrameCollage.on('click', (event) => {
        event.preventDefault();
        photoboothTools.console.log('Showing collage frame over the preview...');
        previewFrameCollage.show();
        previewFramePicture.hide();
        buttonShowFramePicture.hide();
        buttonShowFrameCollage.hide();
        buttonHideFrame.show();
    });

    buttonHideFrame.on('click', (event) => {
        event.preventDefault();
        photoboothTools.console.log('Hiding frames...');
        previewFrameCollage.hide();
        previewFramePicture.hide();
        buttonShowFramePicture.show();
        buttonShowFrameCollage.show();
        buttonHideFrame.hide();
    });

    buttonTakeTestPic.on('click', (event) => {
        event.preventDefault();
        api.stopPreview(false);
        api.takeTestPic();
    });

    previewVideo.on('loadedmetadata', (event) => {
        const videoEl = event.target;
        let newWidth = videoEl.offsetWidth;
        let newHeight = videoEl.offsetHeight;
        if (config.preview.style === PreviewStyle.SCALE_DOWN.valueOf()) {
            newWidth = videoEl.videoWidth;
            newHeight = videoEl.videoHeight;
        }
        if (newWidth !== 0 && newHeight !== 0) {
            previewFramePicture.css('width', newWidth);
            previewFramePicture.css('height', newHeight);
            previewFrameCollage.css('width', newWidth);
            previewFrameCollage.css('height', newHeight);
        }
    });

    return api;
})();

$(function () {
    photoboothPreviewTest.init();
});
