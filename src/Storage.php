<?php

namespace Otaikajang\Marketplace;

use Flarum\Settings\SettingsRepositoryInterface;

/**
 * Private S3/R2 storage helper.
 *
 * Generates short-lived (15 minute) presigned GET URLs using AWS Signature
 * Version 4. This works with any S3-compatible service (AWS S3, Cloudflare R2,
 * MinIO) without needing the AWS SDK installed.
 *
 * Credentials are read from environment variables first, then from Flarum
 * settings. They are never logged or returned in API responses.
 */
class Storage
{
    public const URL_TTL_SECONDS = 900;

    private const ENV_KEYS = [
        'endpoint' => 'MARKETPLACE_S3_ENDPOINT',
        'bucket' => 'MARKETPLACE_S3_BUCKET',
        'region' => 'MARKETPLACE_S3_REGION',
        'access_key' => 'MARKETPLACE_S3_ACCESS_KEY',
        'secret_key' => 'MARKETPLACE_S3_SECRET_KEY',
    ];

    public function __construct(
        protected SettingsRepositoryInterface $settings
    ) {
    }

    /**
     * Whether all required storage credentials are configured.
     */
    public function configured(): bool
    {
        foreach (['endpoint', 'bucket', 'access_key', 'secret_key'] as $key) {
            if ($this->value($key) === null) {
                return false;
            }
        }

        return true;
    }

    /**
     * Generate a presigned GET URL for a private object.
     *
     * @param string $key        Object key in the bucket (e.g. "listings/abc/file.zip")
     * @param int    $expiresIn  Lifetime in seconds (capped at 15 minutes)
     * @param string|null $filename Optional download filename for Content-Disposition
     * @param int|null    $now      Unix timestamp override (for deterministic tests)
     */
    public function presignedUrl(string $key, int $expiresIn = self::URL_TTL_SECONDS, ?string $filename = null, ?int $now = null): ?string
    {
        $key = ltrim(trim($key), '/');

        if (
            $key === ''
            || str_contains($key, '..')
            || preg_match('/[\x00-\x1F\x7F]/', $key)
            || ! $this->configured()
        ) {
            return null;
        }

        $expiresIn = max(60, min($expiresIn, self::URL_TTL_SECONDS));

        $endpoint = (string) $this->value('endpoint');
        $bucket = (string) $this->value('bucket');
        $region = $this->value('region') ?: 'auto';
        $accessKey = (string) $this->value('access_key');
        $secretKey = (string) $this->value('secret_key');

        $parts = parse_url($endpoint);
        $scheme = is_array($parts) && isset($parts['scheme']) ? strtolower((string) $parts['scheme']) : '';

        if (
            ! is_array($parts)
            || ! in_array($scheme, ['http', 'https'], true)
            || empty($parts['host'])
            || isset($parts['user'])
            || isset($parts['pass'])
        ) {
            return null;
        }

        $host = $parts['host'];
        $port = isset($parts['port']) ? ':' . $parts['port'] : '';
        $hostHeader = $host . $port;
        $basePath = rtrim($parts['path'] ?? '', '/');

        $encodedKey = implode('/', array_map('rawurlencode', explode('/', $key)));
        $canonicalUri = $basePath . '/' . rawurlencode($bucket) . '/' . $encodedKey;

        $timestamp = $now ?? time();
        $amzDate = gmdate('Ymd\THis\Z', $timestamp);
        $dateStamp = substr($amzDate, 0, 8);
        $scope = $dateStamp . '/' . $region . '/s3/aws4_request';

        $query = [
            'X-Amz-Algorithm' => 'AWS4-HMAC-SHA256',
            'X-Amz-Credential' => $accessKey . '/' . $scope,
            'X-Amz-Date' => $amzDate,
            'X-Amz-Expires' => (string) $expiresIn,
            'X-Amz-SignedHeaders' => 'host',
        ];

        if ($filename !== null && $filename !== '') {
            $safeName = preg_replace('/[^A-Za-z0-9._ -]/', '_', basename($filename)) ?: 'download';
            $query['response-content-disposition'] = 'attachment; filename="' . $safeName . '"';
        }

        ksort($query, SORT_STRING);

        $canonicalQuery = implode('&', array_map(
            fn (string $k, string $v): string => rawurlencode($k) . '=' . rawurlencode($v),
            array_keys($query),
            array_values($query)
        ));

        $canonicalHeaders = 'host:' . $hostHeader . "\n";
        $signedHeaders = 'host';
        $payloadHash = 'UNSIGNED-PAYLOAD';

        $canonicalRequest = implode("\n", [
            'GET',
            $canonicalUri,
            $canonicalQuery,
            $canonicalHeaders,
            $signedHeaders,
            $payloadHash,
        ]);

        $stringToSign = implode("\n", [
            'AWS4-HMAC-SHA256',
            $amzDate,
            $scope,
            hash('sha256', $canonicalRequest),
        ]);

        $kDate = hash_hmac('sha256', $dateStamp, 'AWS4' . $secretKey, true);
        $kRegion = hash_hmac('sha256', $region, $kDate, true);
        $kService = hash_hmac('sha256', 's3', $kRegion, true);
        $kSigning = hash_hmac('sha256', 'aws4_request', $kService, true);
        $signature = hash_hmac('sha256', $stringToSign, $kSigning);

        return $scheme . '://' . $hostHeader . $canonicalUri . '?' . $canonicalQuery . '&X-Amz-Signature=' . $signature;
    }

    /**
     * Read a storage setting from the environment first, then Flarum settings.
     */
    protected function value(string $key): ?string
    {
        $envName = self::ENV_KEYS[$key] ?? null;

        if ($envName !== null) {
            $fromEnv = getenv($envName);

            if (is_string($fromEnv) && trim($fromEnv) !== '') {
                return trim($fromEnv);
            }
        }

        $value = $this->settings->get('marketplace_storage_' . $key);

        if ($value === null || $value === '') {
            return null;
        }

        return trim((string) $value);
    }
}
