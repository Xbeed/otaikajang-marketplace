import app from 'flarum/forum/app';
import extractText from 'flarum/common/utils/extractText';

export function apiUrl() {
  return app.forum?.attribute('apiUrl') || '/api';
}

export function canViewMarketplace() {
  return app.forum?.attribute('canViewMarketplace') !== false;
}

export function canSubmitListing() {
  return Boolean(app.forum?.attribute('canSubmitListing'));
}

export function canEditOthersListings() {
  return Boolean(app.forum?.attribute('canEditOthersListings'));
}

export function request(path, options = {}) {
  return app.request({
    method: 'GET',
    ...options,
    url: apiUrl() + path,
    // Errors are rendered inline by the marketplace pages.
    errorHandler: () => {},
  });
}

export function apiGet(path) {
  return request(path);
}

export function apiSend(method, path, body) {
  const options = { method };

  if (body !== undefined) {
    options.body = body;
  }

  return request(path, options);
}

export function extractError(error, fallbackKey) {
  const detail = error?.response?.errors?.[0]?.detail;

  if (typeof detail === 'string' && detail !== '') {
    return detail;
  }

  return extractText(app.translator.trans(fallbackKey));
}

export function indexIncluded(payload) {
  const map = {};

  (payload?.included || []).forEach((resource) => {
    map[`${resource.type}:${resource.id}`] = resource;
  });

  return map;
}

export function parseListing(resource, included = {}) {
  const attributes = resource.attributes || {};
  const userId = resource.relationships?.user?.data?.id ?? null;
  const user = userId !== null ? included[`users:${userId}`] : null;
  const files = (resource.relationships?.files?.data || [])
    .map((reference) => included[`files:${reference.id}`])
    .filter(Boolean)
    .map(parseFileResource);

  return {
    id: resource.id,
    title: attributes.title || '',
    description: attributes.description || '',
    price: Number(attributes.price ?? 0),
    status: attributes.status || 'draft',
    type: attributes.type || 'digital',
    isFeatured: !!attributes.isFeatured,
    viewCount: Number(attributes.viewCount ?? 0),
    downloadCount: Number(attributes.downloadCount ?? 0),
    createdAt: attributes.createdAt || null,
    updatedAt: attributes.updatedAt || null,
    canUpdate: !!attributes.canUpdate,
    canDelete: !!attributes.canDelete,
    canPurchase: !!attributes.canPurchase,
    hasPurchased: !!attributes.hasPurchased,
    userId: userId !== null ? String(userId) : null,
    sellerName: attributes.sellerName || user?.attributes?.username || null,
    sellerSlug: attributes.sellerSlug || user?.attributes?.slug || user?.attributes?.username || null,
    sellerAvatarUrl: attributes.sellerAvatarUrl || user?.attributes?.avatarUrl || null,
    sellerGroups: Array.isArray(attributes.sellerGroups) ? attributes.sellerGroups : [],
    sellerVerified: !!attributes.sellerVerified,
    sellerTrusted: !!attributes.sellerTrusted,
    sellerJoinedAt: attributes.sellerJoinedAt || null,
    images: files.filter((file) => file.isListingImage && file.url),
    attachedFiles: files.filter((file) => !file.isListingImage),
  };
}

export function parseOrder(resource) {
  const attributes = resource.attributes || {};

  return {
    id: resource.id,
    amount: Number(attributes.amount ?? 0),
    status: attributes.status || 'pending',
    paymentMethod: attributes.paymentMethod || null,
    transactionId: attributes.transactionId || null,
    createdAt: attributes.createdAt || null,
    updatedAt: attributes.updatedAt || null,
    canSandboxComplete: !!attributes.canSandboxComplete,
    paymentUrl: attributes.paymentUrl || null,
    userId: resource.relationships?.user?.data?.id ?? null,
    listingId: resource.relationships?.listing?.data?.id ?? null,
  };
}

export function parseFileResource(resource) {
  const attributes = resource.attributes || {};

  return {
    id: resource.id,
    name: attributes.name || '',
    mimeType: attributes.mimeType || null,
    size: Number(attributes.size ?? 0),
    isPrimary: !!attributes.isPrimary,
    isListingImage: !!attributes.isListingImage,
    url: attributes.url || null,
    listingId: resource.relationships?.listing?.data?.id ?? null,
  };
}

export function formatPrice(value) {
  const currency = app.forum?.attribute('marketplaceCurrency') || 'MYR';
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return `${currency} 0.00`;
  }

  return `${currency} ${amount.toFixed(2)}`;
}

export function formatBytes(bytes) {
  const value = Number(bytes);

  if (!Number.isFinite(value) || value <= 0) {
    return '0 B';
  }

  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);

  return `${(value / Math.pow(1024, exponent)).toFixed(exponent === 0 ? 0 : 1)} ${units[exponent]}`;
}

export function formatDate(value) {
  if (!value) {
    return '';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toLocaleDateString();
}
