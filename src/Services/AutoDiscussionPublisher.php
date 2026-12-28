<?php

namespace Otaikajang\Marketplace\Services;

use Carbon\Carbon;
use Flarum\Discussion\Discussion;
use Flarum\Foundation\Config;
use Flarum\Post\CommentPost;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\Tags\Event\DiscussionWasTagged;
use Flarum\Tags\Tag;
use Flarum\User\User;
use Illuminate\Contracts\Events\Dispatcher;
use Otaikajang\Marketplace\Models\Listing;
use Psr\Log\LoggerInterface;
use Throwable;

/**
 * Optionally publishes a new marketplace listing as a Flarum discussion
 * assigned to an admin-configured primary tag and secondary tags.
 */
class AutoDiscussionPublisher
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected Dispatcher $events,
        protected Config $config,
        protected LoggerInterface $log
    ) {
    }

    public function enabled(): bool
    {
        return (bool) $this->settings->get('marketplace_auto_discussion', false)
            && class_exists(Tag::class);
    }

    public function publish(Listing $listing, User $actor): ?Discussion
    {
        if (! $this->enabled() || ! $actor->exists) {
            return null;
        }

        // Only active listings are published; drafts must not leak into public
        // discussions before the owner publishes the listing.
        if ($listing->status !== 'active') {
            return null;
        }

        // Never create a second discussion for a listing that already has one.
        if (! empty($listing->discussion_id)) {
            return null;
        }

        $primaryId = (int) $this->settings->get('marketplace_primary_tag_id', 0);
        $secondaryIds = $this->parseIds((string) $this->settings->get('marketplace_secondary_tag_ids', ''));

        if ($primaryId <= 0) {
            return null;
        }

        $allIds = array_values(array_unique(array_merge([$primaryId], $secondaryIds)));
        $tags = Tag::whereIn('id', $allIds)->get()->keyBy('id');

        if (! $tags->has($primaryId)) {
            return null;
        }

        // Respect each tag's own startDiscussion permission for this actor.
        $allowed = $tags->filter(fn (Tag $tag) => $actor->can('startDiscussion', $tag));

        if (! $allowed->has($primaryId)) {
            return null;
        }

        $primaryTag = $allowed->get($primaryId);
        $secondaryTags = $allowed->filter(fn (Tag $tag) => (int) $tag->id !== $primaryId)->values();

        $tagIds = array_map(fn (Tag $tag) => (int) $tag->id, array_merge([$primaryTag], $secondaryTags->all()));
        $baseUrl = rtrim((string) $this->config->url(), '/');
        $listingUrl = $baseUrl.'/marketplace/listing/'.$listing->id;
        $currency = (string) $this->settings->get('marketplace_currency', 'MYR');
        $label = $this->label();
        $safeTitle = trim(strip_tags((string) $listing->title)) ?: 'Marketplace listing';
        $title = $label !== '' ? '['.$label.'] '.$safeTitle : $safeTitle;
        $title = trim(preg_replace('/\s+/u', ' ', $title) ?? $title);
        $title = mb_substr($title !== '' ? $title : 'Marketplace listing', 0, 255);

        $safeDescription = trim(strip_tags((string) $listing->description)) ?: 'No description provided.';
        $price = (float) $listing->price <= 0 ? 'Free' : $currency.' '.number_format((float) $listing->price, 2);
        $content = sprintf(
            "# <i class=\"fas fa-store\"></i> %s\n\n%s\n\n---\n\n<i class=\"fas fa-tag\"></i> **Price**  \n%s\n\n<i class=\"fas fa-box\"></i> **Type**  \n%s\n\n<i class=\"fas fa-user\"></i> **Seller**  \n%s\n\n<i class=\"fas fa-circle-check\"></i> **Status**  \nAvailable\n\n[<i class=\"fas fa-cart-shopping\"></i> View listing and purchase](%s)\n\n<i class=\"fas fa-comments\"></i> Questions are welcome in this discussion.",
            $safeTitle,
            $safeDescription,
            $price,
            ucfirst((string) $listing->type),
            trim((string) ($actor->display_name ?: $actor->username)),
            $listingUrl
        );

        try {
            $discussion = Discussion::start($title, $actor);
            $discussion->save();
            $this->dispatchEvents($discussion, $actor);

            $post = new CommentPost();
            $post->discussion_id = $discussion->id;
            $post->user_id = $actor->id;
            $post->content = $content;
            $post->created_at = Carbon::now();
            $post->save();
            $this->dispatchEvents($post, $actor);

            $discussion->setFirstPost($post);
            $discussion->setLastPost($post);
            $discussion->save();

            $discussion->tags()->sync($tagIds);
            $discussion->unsetRelation('tags');
            $discussion->raise(new DiscussionWasTagged($discussion, $actor, []));
            $this->dispatchEvents($discussion, $actor);

            $listing->discussion_id = (int) $discussion->id;
            $listing->saveQuietly();

            return $discussion->refresh();
        } catch (Throwable $e) {
            $this->log->error('Failed to auto-publish marketplace discussion: '.$e->getMessage(), [
                'listing_id' => $listing->id,
            ]);

            return null;
        }
    }

    protected function label(): string
    {
        $raw = (string) $this->settings->get('marketplace_auto_discussion_label', 'Marketplace listing');
        $label = trim(preg_replace('/\s+/u', ' ', strip_tags($raw)) ?? '');

        return mb_substr($label, 0, 60);
    }

    protected function parseIds(string $raw): array
    {
        return array_values(array_filter(
            array_map('intval', preg_split('/[^0-9]+/', $raw) ?: []),
            fn (int $id) => $id > 0
        ));
    }

    protected function dispatchEvents(object $entity, User $actor): void
    {
        if (! method_exists($entity, 'releaseEvents')) {
            return;
        }

        foreach ($entity->releaseEvents() as $event) {
            if (property_exists($event, 'actor') && ! $event->actor) {
                $event->actor = $actor;
            }

            $this->events->dispatch($event);
        }
    }
}
