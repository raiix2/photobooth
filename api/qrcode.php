<?php

/** @var array $config */

use Photobooth\Service\RemoteStorageService;
use Photobooth\Service\JsonDatabaseManagerService;
use Photobooth\Utility\PathUtility;
use Photobooth\Utility\DatabaseUtility;
use Photobooth\Utility\QrCodeUtility;

require_once '../lib/boot.php';

$filename = (isset($_GET['filename']) && $_GET['filename']) != '' ? $_GET['filename'] : false;
$url = $config['qr']['url'];
if ($filename) {
    $filename = basename((string)$filename);
    if ($filename === '' || !preg_match('/^[A-Za-z0-9._-]+$/', $filename)) {
        http_response_code(400);
        echo 'Invalid filename.';
        exit();
    }
    $remoteStorageService = RemoteStorageService::getInstance();
    // Video processing keeps videos, GIFs, collages and extracted frames local.
    $videoOutput = preg_match('/\.(?:(?:gif|mp4|mov|webm)|mp4-(?:collage|[0-9]{2})\.jpg)$/iD', $filename) === 1;
    if ($remoteStorageService->hasPublicUrl() && !$videoOutput) {
        $url = $remoteStorageService->getPhotoUrl($filename);
    } 
    elseif ($config['rclone']['enabled']) {
        $jsonDatabase = JsonDatabaseManagerService::getInstance();
        $fileUrls = $jsonDatabase->getEntryFromDB(strtolower(pathinfo($filename, PATHINFO_FILENAME)));
        $linktype = (isset($_GET['link']) && in_array($_GET['link'], DatabaseUtility::VALID_LINKS)) ? $_GET['link'] : 'image';
        switch($linktype) {
            case 'image':
                $url = $fileUrls[DatabaseUtility::IMAGE_URL_KEY];
                break;
            case 'video':
                $url = $fileUrls[DatabaseUtility::VIDEO_URL_KEY];
                break;
        }
    } else {
        if ($config['ftp']['enabled'] && $config['ftp']['useForQr']) {
            $remoteStorageService = RemoteStorageService::getInstance();
            $url = $remoteStorageService->getWebpageUri();
            if ($config['qr']['append_filename']) {
                $url .= '/images/';
            }
        }
        if ($config['qr']['append_filename']) {
            $url .= $filename;
        }
    }

    $url = PathUtility::getPublicPath($url, true);
    
    try {
        $result = QrCodeUtility::create($url);
        header('Content-Type: ' . $result->getMimeType());
        echo $result->getString();
    } catch (\Exception $e) {
        http_response_code(500);
        echo 'Error generating QR Code.';
        if ($config['dev']['loglevel'] > 1) {
            echo $e->getMessage();
        }
    }

} else {
    http_response_code(400);
    echo 'No filename defined.';
}
exit();
