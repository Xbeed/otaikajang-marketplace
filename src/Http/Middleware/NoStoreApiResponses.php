<?php

namespace Otaikajang\Marketplace\Http\Middleware;

use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\MiddlewareInterface;
use Psr\Http\Server\RequestHandlerInterface;

/**
 * Prevent CDNs and browsers from caching API responses.
 *
 * Staging sits behind Cloudflare, whose cache rule was caching guest 404
 * responses for private listings and serving them to the owner. API responses
 * are actor-specific, so none of them should ever be stored by a shared cache.
 */
class NoStoreApiResponses implements MiddlewareInterface
{
    public function process(ServerRequestInterface $request, RequestHandlerInterface $handler): ResponseInterface
    {
        return $handler->handle($request)
            ->withHeader('Cache-Control', 'private, no-store, max-age=0')
            ->withHeader('Pragma', 'no-cache');
    }
}
