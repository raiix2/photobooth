<?php

/** @var array $config */

require_once '../lib/boot.php';

use Photobooth\Enum\FolderEnum;
use Photobooth\Service\JsonDatabaseManagerService;
use Photobooth\Service\LoggerService;
use Photobooth\Service\RcloneService;

header('Content-Type: application/json');
// TODO: Use csrf in curl calls
//checkCsrfOrFail($_POST);

$logger = LoggerService::getInstance()->getLogger('main');
$logger->debug(basename($_SERVER['PHP_SELF']));

$jsonDatabase = JsonDatabaseManagerService::getInstance();
$rclone = RcloneService::getInstance();

try {
    if (empty($_POST['file'])) {
        throw new \Exception('No file provided');
    }

    $vars['fileName'] = basename((string)$_POST['file']);
    if ($vars['fileName'] === '' || (!str_starts_with($_POST['file'], FolderEnum::IMAGES->absolute()) && !str_starts_with($_POST['file'], FolderEnum::VIDEOS->absolute())) || !preg_match('/^[A-Za-z0-9._-]+$/', $vars['fileName'])) {
        throw new \Exception('Invalid file name provided');
    }
} catch (\Exception $e) {
    // Handle the exception
    $logger->error($e->getMessage(), $_POST);
    echo json_encode(['error' => $e->getMessage()]);
    die();
}

// Store image on remote drive and store url in database
if ($config['rclone']['enabled']) {
    $logger->debug('Upload to remote drive: ' . $vars['fileName']);
    $baseName = strtolower(pathinfo($vars['fileName'], PATHINFO_FILENAME));
    $link = $rclone->write($_POST['file']);
    if ($config['database']['enabled']) {
        $logger->debug(sprintf('Add to db %s : %s', $baseName, $link));
        if(str_ends_with($vars['fileName'], 'mp4')) {
            $jsonDatabase->appendVideoUrlToDB($baseName, $link);
        }
        else {
            $jsonDatabase->appendImageUrlToDB($baseName, $link);
        }
    }
}


$data = [
    'file' => $vars['fileName']
];

$logger->debug('File uploaded', $data);
echo json_encode($data);

exit();
