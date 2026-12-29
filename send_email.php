<?php
header('Content-Type: application/json; charset=UTF-8');

// --- CONFIGURATION ---
// L'adresse email où vous souhaitez recevoir les messages.
$recipient_email = "contact@conception-ea.fr";
// Expéditeur fixe du domaine qui héberge le site (OVH) : un From d'un autre domaine part en spam.
$sender_email = "no-reply@cea-ingenierie.fr";
// Anti-abus : nombre d'envois maximum par adresse IP et par heure
$max_per_hour = 5;

function reply($code, $status, $message) {
    http_response_code($code);
    echo json_encode(['status' => $status, 'message' => $message]);
    exit;
}

// Texte brut sur une ligne (nom, sujet) : pas de retour à la ligne ni de caractère de contrôle
function one_line($value, $max) {
    $value = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string) $value);
    return mb_substr(trim($value), 0, $max, 'UTF-8');
}

// --- SCRIPT ---

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    reply(405, 'error', 'Méthode non autorisée.');
}

// Anti-CSRF : n'accepter que les envois faits depuis le site lui-même. Les navigateurs
// envoient toujours Origin sur un POST ; Referer sert de secours pour les plus anciens.
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin === '' && !empty($_SERVER['HTTP_REFERER'])) {
    $origin = preg_replace('#^(https?://[^/]+).*$#', '$1', $_SERVER['HTTP_REFERER']);
}
if (!in_array(strtolower($origin), ['https://www.cea-ingenierie.fr', 'https://cea-ingenierie.fr'], true)) {
    reply(403, 'error', 'Requête refusée.');
}

// Piège à robots : champ invisible pour un humain, rempli par les robots.
// On répond « succès » pour ne pas leur apprendre à le contourner.
if (!empty($_POST['website'])) {
    reply(200, 'success', 'Message envoyé avec succès !');
}

// Formulaire envoyé moins de 3 secondes après l'affichage de la page : robot.
// La durée est mesurée par le navigateur : comparer son heure à celle du serveur faisait
// perdre les messages des visiteurs dont l'horloge avance.
$elapsed = (string) ($_POST['form_elapsed'] ?? '');
if (preg_match('/^\d+$/', $elapsed) && (int) $elapsed < 3000) {
    reply(200, 'success', 'Message envoyé avec succès !');
}

// Le texte du mail est en text/plain : on ne transforme pas les caractères en entités HTML
// (sinon « J'ai » arrivait en « J&#039;ai »).
$name = one_line($_POST['name'] ?? '', 200);
$email = trim((string) ($_POST['email'] ?? ''));
$subject = one_line($_POST['subject'] ?? '', 200);
$message = trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/u', '', (string) ($_POST['message'] ?? '')));

if ($name === '' || $email === '' || $subject === '' || $message === '') {
    reply(400, 'error', 'Veuillez remplir tous les champs requis.');
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || preg_match('/[\r\n]/', $email)) {
    reply(400, 'error', 'Veuillez fournir une adresse email valide.');
}
if (mb_strlen($message, 'UTF-8') > 5000) {
    reply(400, 'error', 'Votre message est trop long (5000 caractères maximum).');
}

// Limite d'envoi par IP (fichier temporaire, réinitialisé chaque heure)
$ip = $_SERVER['REMOTE_ADDR'] ?? 'inconnue';
$counter_file = sys_get_temp_dir() . '/cea-contact-' . hash('sha256', $ip . date('YmdH'));
$count = (int) @file_get_contents($counter_file);
if ($count >= $max_per_hour) {
    reply(429, 'error', 'Trop de messages envoyés. Merci de réessayer plus tard ou de nous appeler.');
}
@file_put_contents($counter_file, (string) ($count + 1), LOCK_EX);

// 3 liens ou plus : message signalé dans l'objet, mais toujours transmis
$links = preg_match_all('#(?:https?://|\bwww\.)\S+#iu', "$name $subject $message");
$prefix = $links >= 3 ? '[Spam possible] ' : '';

// Construction de l'email
$email_subject = mb_encode_mimeheader($prefix . "Nouveau message du site CEA : " . $subject, 'UTF-8', 'B', "\r\n");

$email_body = "Vous avez reçu un nouveau message depuis le formulaire de contact de votre site.\n\n";
$email_body .= "Nom: $name\n";
$email_body .= "Email: $email\n";
$email_body .= "Sujet: $subject\n\n";
$email_body .= "Message:\n$message\n";

$headers = "From: " . mb_encode_mimeheader('Site CEA Ingénierie', 'UTF-8', 'B') . " <$sender_email>\r\n";
$headers .= "Reply-To: $email\r\n";
$headers .= "MIME-Version: 1.0\r\n";
$headers .= "Content-Type: text/plain; charset=UTF-8\r\n";
$headers .= "Content-Transfer-Encoding: 8bit";

if (mail($recipient_email, $email_subject, $email_body, $headers)) {
    reply(200, 'success', 'Message envoyé avec succès !');
}
reply(500, 'error', 'Une erreur est survenue lors de l\'envoi de l\'email.');
