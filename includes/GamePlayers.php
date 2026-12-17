<?php

final class GamePlayers
{
    public const MIN_PASSWORD_LENGTH = 6;
    private const SESSION_LIFETIME = 14 * 86400;
    private const REMEMBER_DAYS = 90;
    private const REMEMBER_COOKIE = 'ikamy_game_login';
    private const HINT_COOKIE = 'ikamy_game_player';

    public static function secureSessionCookies(): void
    {
        ini_set('session.use_strict_mode', '1');
        ini_set('session.cookie_httponly', '1');
        ini_set('session.cookie_samesite', 'Lax');
        if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
            ini_set('session.cookie_secure', '1');
        }
    }

    public static function available(): bool
    {
        global $database;
        static $available;
        return $available ??= $database && (int) $database->fetch_array($database->query(
            "SELECT (
                SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE()
                    AND table_name IN ('game_players', 'game_player_settings', 'game_results', 'game_login_limits',
                      'game_player_logins', 'game_player_revisions', 'game_groups', 'game_group_members')
             ) = 8 AND EXISTS (
                SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE()
                    AND table_name = 'game_players' AND column_name = 'suspended_at'
             ) AND EXISTS (
                SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE()
                    AND table_name = 'game_results' AND column_name = 'played_with'
             ) AND EXISTS (
                SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE()
                    AND table_name = 'game_results' AND column_name = 'group_id'
             ) AS ready"
        ))['ready'] === 1;
    }

    public static function canManage(): bool
    {
        global $session;
        return $session->has_valid_login() && User::is_kamy();
    }

    public static function player(): ?array
    {
        global $database, $session;
        $hosted = $_SESSION['game_hosted_player'] ?? null;
        if ($hosted) {
            if (self::available() && self::canManage() && $hosted['owner'] === (int) $session->user_id) {
                $player = $database->fetch_array($database->query_prepared(
                    'SELECT id, nickname FROM game_players WHERE id = ? AND credential_version = ? AND suspended_at IS NULL',
                    [$hosted['id'], $hosted['version']]
                ));
                if ($player) return $player + ['played_with' => $hosted['host']];
            }
            unset($_SESSION['game_hosted_player']);
        }
        $player = self::personalPlayer();
        if (!$player && isset($_COOKIE[self::HINT_COOKIE])) self::setHintCookie(false);
        return $player;
    }

    public static function hasGameSession(): bool
    {
        return isset($_COOKIE[session_name()]) || isset($_COOKIE[self::REMEMBER_COOKIE]);
    }

    public static function personalPlayer(): ?array
    {
        global $database;
        $login = $_SESSION['game_player'] ?? null;
        if (!$login && !isset($_COOKIE[self::REMEMBER_COOKIE])) return null;
        if (!self::available()) return null;

        if ($login && $login['expires'] > time()) {
            $player = $database->fetch_array($database->query_prepared(
                'SELECT id, nickname FROM game_players
                 WHERE id = ? AND credential_version = ? AND password_hash IS NOT NULL AND suspended_at IS NULL',
                [$login['id'], $login['version']]
            ));
            if ($player) {
                if (self::rememberToken() === null && !headers_sent()) {
                    self::rememberLogin((int) $player['id'], (int) $login['version']);
                }
                return $player;
            }
        }
        unset($_SESSION['game_player']);
        return self::restoreLogin();
    }

    public static function playerPicker(?array $player): ?array
    {
        global $database;
        if (!self::available() || !self::canManage()) return null;
        $personal = self::personalPlayer();
        $choices = $database->query_prepared(
            'SELECT id, nickname FROM game_players WHERE suspended_at IS NULL AND id <> ? ORDER BY nickname',
            [(int) ($personal['id'] ?? 0)]
        )->fetch_all(MYSQLI_ASSOC);
        return [
            'personal' => $personal['nickname'] ?? null,
            'selected' => isset($player['played_with']) ? (int) $player['id'] : 0,
            'choices' => $choices,
        ];
    }

    public static function selectPlayer(int $id): bool
    {
        global $database, $session;
        if (!self::available() || !self::canManage()) return false;
        $personal = self::personalPlayer();
        if ($id === 0 || $id === (int) ($personal['id'] ?? 0)) {
            unset($_SESSION['game_hosted_player']);
            self::setHintCookie($personal !== null);
            return true;
        }
        $player = $database->fetch_array($database->query_prepared(
            'SELECT credential_version FROM game_players WHERE id = ? AND suspended_at IS NULL',
            [$id]
        ));
        if (!$player) return false;

        $_SESSION['game_hosted_player'] = [
            'owner' => (int) $session->user_id,
            'id' => $id,
            'version' => (int) $player['credential_version'],
            'host' => $personal['nickname'] ?? 'Kamy',
        ];
        self::setHintCookie(true);
        return true;
    }

    public static function csrf(): string
    {
        return $_SESSION['game_csrf'] ??= csrf_token();
    }

    public static function validCsrf(mixed $token): bool
    {
        return is_string($token) && isset($_SESSION['game_csrf']) && hash_equals($_SESSION['game_csrf'], $token);
    }

    public static function validNickname(string $nickname): bool
    {
        return (bool) preg_match("/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._'’-]{1,27}$/uD", $nickname);
    }

    public static function validPassword(string $password): bool
    {
        return self::canVerifyPassword($password)
            && mb_check_encoding($password, 'UTF-8')
            && mb_strlen($password, 'UTF-8') >= self::MIN_PASSWORD_LENGTH;
    }

    private static function canVerifyPassword(string $password): bool
    {
        return $password !== '' && strlen($password) <= 72 && !str_contains($password, "\0");
    }

    public static function roster(): array
    {
        global $database;
        $result = $database->query(
            'SELECT id, nickname, password_hash IS NOT NULL AS active, suspended_at IS NOT NULL AS suspended
             FROM game_players ORDER BY nickname'
        );
        return $result->fetch_all(MYSQLI_ASSOC);
    }

    public static function invite(string $nickname): ?string
    {
        global $database;
        $token = bin2hex(random_bytes(32));
        try {
            $database->execute_prepared(
                'INSERT INTO game_players (nickname, invitation_hash, invitation_expires)
                 VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 DAY))',
                [$nickname, hash('sha256', $token)]
            );
        } catch (mysqli_sql_exception $exception) {
            if ($exception->getCode() === 1062) return null;
            throw $exception;
        }
        return $token;
    }

    public static function renewInvitation(int $id): ?string
    {
        global $database;
        $token = bin2hex(random_bytes(32));
        $database->execute_prepared(
            'UPDATE game_players SET invitation_hash = ?, invitation_expires = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 DAY)
             WHERE id = ? AND suspended_at IS NULL',
            [hash('sha256', $token), $id]
        );
        return $database->affected_rows() === 1 ? $token : null;
    }

    public static function remove(int $id): bool
    {
        global $database;
        $database->execute_prepared('DELETE FROM game_players WHERE id = ?', [$id]);
        return $database->affected_rows() === 1;
    }

    public static function setSuspended(int $id, bool $suspended): bool
    {
        global $database;
        // Incrementing the version keeps previously issued sessions invalid after reactivation.
        $sql = $suspended
            ? 'UPDATE game_players SET suspended_at = UTC_TIMESTAMP(), credential_version = credential_version + 1
               WHERE id = ? AND suspended_at IS NULL'
            : 'UPDATE game_players SET suspended_at = NULL WHERE id = ? AND suspended_at IS NOT NULL';
        $database->execute_prepared($sql, [$id]);
        return $database->affected_rows() === 1;
    }

    public static function invitation(string $token): ?array
    {
        global $database;
        if (!preg_match('/^[a-f0-9]{64}$/D', $token)) return null;
        return $database->fetch_array($database->query_prepared(
            'SELECT id, nickname, credential_version, password_hash IS NOT NULL AS active FROM game_players
             WHERE invitation_hash = ? AND invitation_expires >= UTC_TIMESTAMP() AND suspended_at IS NULL',
            [hash('sha256', $token)]
        )) ?: null;
    }

    public static function activate(string $token, string $password): bool
    {
        global $database;
        $player = self::invitation($token);
        if (!$player) return false;

        $database->execute_prepared(
            'UPDATE game_players SET password_hash = ?, credential_version = credential_version + 1,
             invitation_hash = NULL, invitation_expires = NULL
             WHERE id = ? AND invitation_hash = ? AND invitation_expires >= UTC_TIMESTAMP()
               AND credential_version = ? AND suspended_at IS NULL',
            [password_hash($password, PASSWORD_DEFAULT), (int) $player['id'], hash('sha256', $token), (int) $player['credential_version']]
        );
        if ($database->affected_rows() !== 1) return false;

        self::signIn((int) $player['id'], (int) $player['credential_version'] + 1);
        return true;
    }

    public static function authenticate(string $nickname, string $password, bool $keepSharedPlayer = false): bool
    {
        global $database;
        if (!self::canVerifyPassword($password) || !self::allowLoginAttempt()) return false;
        $player = $database->fetch_array($database->query_prepared(
            'SELECT id, password_hash, credential_version FROM game_players WHERE nickname = ? AND suspended_at IS NULL',
            [$nickname]
        ));
        $hash = $player['password_hash'] ?? '$2y$12$M0p4uA17NUIRXvTttXfWSOQZjBa7Z3zOk5BV9BKvNBnCM/PhC93lO';
        if (!password_verify($password, $hash) || empty($player['password_hash'])) return false;

        if (password_needs_rehash($hash, PASSWORD_DEFAULT)) {
            $database->execute_prepared(
                'UPDATE game_players SET password_hash = ? WHERE id = ? AND credential_version = ?',
                [password_hash($password, PASSWORD_DEFAULT), (int) $player['id'], (int) $player['credential_version']]
            );
        }
        self::signIn((int) $player['id'], (int) $player['credential_version'], $keepSharedPlayer);
        return true;
    }

    private static function allowLoginAttempt(): bool
    {
        global $database;
        $fingerprint = hash('sha256', $_SERVER['REMOTE_ADDR'] ?? '');
        $database->execute_prepared(
            'INSERT INTO game_login_limits (fingerprint, attempts, started_at) VALUES (?, 1, UTC_TIMESTAMP())
             ON DUPLICATE KEY UPDATE
                attempts = IF(started_at < UTC_TIMESTAMP() - INTERVAL 15 MINUTE, 1, LEAST(attempts + 1, 100)),
                started_at = IF(started_at < UTC_TIMESTAMP() - INTERVAL 15 MINUTE, UTC_TIMESTAMP(), started_at)',
            [$fingerprint]
        );
        if (random_int(1, 100) === 1) {
            $database->query('DELETE FROM game_login_limits WHERE started_at < UTC_TIMESTAMP() - INTERVAL 1 DAY');
        }
        $row = $database->fetch_array($database->query_prepared(
            'SELECT attempts FROM game_login_limits WHERE fingerprint = ?', [$fingerprint]
        ));
        return (int) $row['attempts'] <= 20;
    }

    private static function signIn(int $id, int $version, bool $keepSharedPlayer = false): void
    {
        self::revokeRememberedLogin();
        self::rememberLogin($id, $version);
        if (!$keepSharedPlayer) unset($_SESSION['game_hosted_player']);
        self::startPersonalSession($id, $version);
    }

    private static function rememberLogin(int $id, int $version): void
    {
        global $database;
        $token = bin2hex(random_bytes(32));
        $database->execute_prepared(
            'INSERT INTO game_player_logins (token_hash, player_id, credential_version, expires_at)
             VALUES (?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ' . self::REMEMBER_DAYS . ' DAY))',
            [hash('sha256', $token), $id, $version]
        );
        if (random_int(1, 50) === 1) {
            $database->query('DELETE FROM game_player_logins WHERE expires_at <= UTC_TIMESTAMP()');
        }
        $_COOKIE[self::REMEMBER_COOKIE] = $token;
        self::setGameCookie(self::REMEMBER_COOKIE, $token, time() + self::REMEMBER_DAYS * 86400);
    }

    private static function startPersonalSession(int $id, int $version): void
    {
        session_regenerate_id(true);
        $_SESSION['game_player'] = ['id' => $id, 'version' => $version, 'expires' => time() + self::SESSION_LIFETIME];
        unset($_SESSION['game_csrf']);
        self::setHintCookie(true);
    }

    private static function rememberToken(): ?string
    {
        $token = $_COOKIE[self::REMEMBER_COOKIE] ?? null;
        return is_string($token) && preg_match('/^[a-f0-9]{64}$/D', $token) ? $token : null;
    }

    private static function restoreLogin(): ?array
    {
        global $database;
        $token = self::rememberToken();
        if ($token === null) return null;
        $hash = hash('sha256', $token);
        $player = $database->fetch_array($database->query_prepared(
            'SELECT p.id, p.nickname, p.credential_version
             FROM game_player_logins l JOIN game_players p ON p.id = l.player_id
             WHERE l.token_hash = ? AND l.expires_at > UTC_TIMESTAMP()
               AND p.credential_version = l.credential_version AND p.suspended_at IS NULL AND p.password_hash IS NOT NULL',
            [$hash]
        ));
        if (!$player) {
            self::revokeRememberedLogin();
            return null;
        }
        $database->execute_prepared(
            'UPDATE game_player_logins SET expires_at = DATE_ADD(UTC_TIMESTAMP(), INTERVAL ' . self::REMEMBER_DAYS . ' DAY)
             WHERE token_hash = ?',
            [$hash]
        );
        self::setGameCookie(self::REMEMBER_COOKIE, $token, time() + self::REMEMBER_DAYS * 86400);
        self::startPersonalSession((int) $player['id'], (int) $player['credential_version']);
        return ['id' => $player['id'], 'nickname' => $player['nickname']];
    }

    private static function revokeRememberedLogin(): void
    {
        global $database;
        $token = self::rememberToken();
        if ($token !== null && self::available()) {
            $database->execute_prepared('DELETE FROM game_player_logins WHERE token_hash = ?', [hash('sha256', $token)]);
        }
        if (isset($_COOKIE[self::REMEMBER_COOKIE])) {
            unset($_COOKIE[self::REMEMBER_COOKIE]);
            self::setGameCookie(self::REMEMBER_COOKIE, '', time() - 3600);
        }
    }

    public static function signOut(bool $keepSharedPlayer = false): void
    {
        self::revokeRememberedLogin();
        unset($_SESSION['game_player'], $_SESSION['game_csrf']);
        if (!$keepSharedPlayer) unset($_SESSION['game_hosted_player']);
        self::setHintCookie(isset($_SESSION['game_hosted_player']));
    }

    // The cookie keeps signed-in Math Rain players on their current local host.
    // Authentication always comes from the PHP session and the player's current credentials.
    private static function setHintCookie(bool $signedIn): void
    {
        self::setGameCookie(self::HINT_COOKIE, $signedIn ? '1' : '', time() + ($signedIn ? self::REMEMBER_DAYS * 86400 : -3600));
    }

    private static function setGameCookie(string $name, string $value, int $expires): void
    {
        setcookie($name, $value, [
            'expires' => $expires,
            'path' => '/jeux/',
            'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
    }
}
