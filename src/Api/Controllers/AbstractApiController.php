<?php

namespace Otaikajang\Marketplace\Api\Controllers;

use Flarum\Http\RequestUtil;
use Flarum\User\User;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;

abstract class AbstractApiController implements RequestHandlerInterface
{
    protected function actor(ServerRequestInterface $request): User
    {
        return RequestUtil::getActor($request);
    }

    protected function routeParam(ServerRequestInterface $request, string $name): ?string
    {
        $params = $request->getAttribute('routeParameters', []);
        $value = $params[$name] ?? $request->getQueryParams()[$name] ?? null;

        return is_scalar($value) ? (string) $value : null;
    }

    protected function error(int $status, string $code, string $detail): JsonResponse
    {
        $titles = [
            400 => 'Bad Request',
            401 => 'Unauthenticated',
            403 => 'Forbidden',
            404 => 'Not Found',
            409 => 'Conflict',
            422 => 'Unprocessable Entity',
            502 => 'Bad Gateway',
            503 => 'Service Unavailable',
        ];

        return new JsonResponse([
            'errors' => [[
                'status' => (string) $status,
                'code' => $code,
                'title' => $titles[$status] ?? 'Error',
                'detail' => $detail,
            ]],
        ], $status);
    }

    protected function guestError(): JsonResponse
    {
        return $this->error(401, 'not_authenticated', 'You must be logged in.');
    }
}
