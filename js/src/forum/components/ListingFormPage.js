import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import PageStructure from 'flarum/forum/components/PageStructure';
import IndexSidebar from 'flarum/forum/components/IndexSidebar';
import Alert from 'flarum/common/components/Alert';
import Button from 'flarum/common/components/Button';
import Form from 'flarum/common/components/Form';
import Input from 'flarum/common/components/Input';
import LinkButton from 'flarum/common/components/LinkButton';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Placeholder from 'flarum/common/components/Placeholder';
import Select from 'flarum/common/components/Select';
import extractText from 'flarum/common/utils/extractText';
import {
  apiGet,
  apiSend,
  canSubmitListing,
  canViewMarketplace,
  extractError,
  indexIncluded,
  parseListing,
} from '../helpers/api';

const MAX_IMAGES = 5;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export default class ListingFormPage extends Page {
  oninit(vnode) {
    super.oninit(vnode);

    this.id = m.route.param('id');
    this.isEdit = !!this.id;
    this.title = '';
    this.description = '';
    this.price = '0';
    this.type = 'digital';
    this.status = 'active';
    this.loading = false;
    this.saving = false;
    this.error = null;
    this.loadError = null;
    this.images = [];
    this.pendingImages = [];
    this.imageError = null;
    this.uploading = false;
    this.removingImageId = null;

    if (this.isEdit && canViewMarketplace()) {
      this.loadListing();
    }
  }

  oncreate(vnode) {
    super.oncreate(vnode);
    app.setTitle(
      extractText(
        app.translator.trans(
          this.isEdit
            ? 'otaikajang-marketplace.forum.form.edit_title'
            : 'otaikajang-marketplace.forum.form.create_title'
        )
      )
    );
  }

  ondestroy() {
    this.pendingImages.forEach((image) => URL.revokeObjectURL(image.url));
  }

  totalImages() {
    return this.images.length + this.pendingImages.length;
  }

  canAddImages() {
    return this.totalImages() < MAX_IMAGES && !this.saving && !this.uploading;
  }

  async loadListing() {
    this.loading = true;
    this.loadError = null;
    m.redraw();

    try {
      const payload = await apiGet(`/listings/${encodeURIComponent(this.id)}?include=user,files`);
      const listing = parseListing(payload.data, indexIncluded(payload));

      if (!listing.canUpdate) {
        this.loadError = extractText(
          app.translator.trans('otaikajang-marketplace.forum.form.permission_denied')
        );
        return;
      }

      this.title = listing.title || '';
      this.description = listing.description || '';
      this.price = String(Number(listing.price ?? 0));
      this.type = listing.type || 'digital';
      this.status = listing.status || 'draft';
      this.images = (listing.images || []).map((image) => ({
        id: image.id,
        url: image.url,
        name: image.name,
      }));
    } catch (error) {
      this.loadError = extractError(error, 'otaikajang-marketplace.forum.form.load_error');
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  addFiles(fileList) {
    this.imageError = null;

    if (this.totalImages() >= MAX_IMAGES) {
      this.imageError = extractText(
        app.translator.trans('otaikajang-marketplace.forum.form.image_limit_reached', { max: MAX_IMAGES })
      );
      m.redraw();
      return;
    }

    const files = Array.from(fileList || []);
    let accepted = 0;

    for (const file of files) {
      if (this.totalImages() >= MAX_IMAGES) {
        this.imageError = extractText(
          app.translator.trans('otaikajang-marketplace.forum.form.image_limit_reached', { max: MAX_IMAGES })
        );
        break;
      }

      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        this.imageError = extractText(
          app.translator.trans('otaikajang-marketplace.forum.form.image_invalid_type')
        );
        continue;
      }

      if (file.size > MAX_IMAGE_BYTES) {
        this.imageError = extractText(
          app.translator.trans('otaikajang-marketplace.forum.form.image_too_large')
        );
        continue;
      }

      this.pendingImages.push({
        file,
        url: URL.createObjectURL(file),
      });
      accepted += 1;
    }

    if (accepted > 0) {
      this.error = null;
    }

    m.redraw();
  }

  removePendingImage(index) {
    const image = this.pendingImages[index];

    if (!image) {
      return;
    }

    URL.revokeObjectURL(image.url);
    this.pendingImages.splice(index, 1);
    this.imageError = null;
    m.redraw();
  }

  async removeExistingImage(image) {
    if (this.removingImageId || this.uploading || this.saving) {
      return;
    }

    this.removingImageId = image.id;
    this.imageError = null;
    m.redraw();

    try {
      await apiSend('DELETE', `/marketplace/images/${encodeURIComponent(image.id)}`);
      this.images = this.images.filter((item) => item.id !== image.id);
    } catch (error) {
      this.imageError = extractError(error, 'otaikajang-marketplace.forum.form.image_remove_failed');
    } finally {
      this.removingImageId = null;
      m.redraw();
    }
  }

  async submit() {
    if (this.saving || this.uploading) {
      return;
    }

    this.error = null;

    const title = String(this.title || '').trim();
    const price = Number(this.price);

    if (!title || String(this.price).trim() === '' || !Number.isFinite(price) || price < 0) {
      this.error = extractText(
        app.translator.trans('otaikajang-marketplace.forum.form.validation_required')
      );
      m.redraw();
      return;
    }

    this.saving = true;
    m.redraw();

    let uploadPhase = false;

    try {
      const attributes = {
        title,
        description: this.description || '',
        price,
        type: this.type,
        status: this.status,
      };

      const payload = this.isEdit
        ? { data: { type: 'listings', id: this.id, attributes } }
        : { data: { type: 'listings', attributes } };

      const response = this.isEdit
        ? await apiSend('PATCH', `/listings/${encodeURIComponent(this.id)}`, payload)
        : await apiSend('POST', '/listings', payload);

      const id = response?.data?.id || this.id;

      if (!id) {
        throw new Error('Unable to determine the saved listing id.');
      }

      // A newly created listing stays on this page if image upload fails, so a
      // retry updates the same listing instead of creating a duplicate.
      this.id = id;
      this.isEdit = true;

      if (this.pendingImages.length) {
        uploadPhase = true;
        this.uploading = true;
        m.redraw();

        const formData = new FormData();

        this.pendingImages.forEach((image) => {
          formData.append('images[]', image.file, image.file.name);
        });

        await apiSend('POST', `/marketplace/listings/${encodeURIComponent(id)}/images`, formData);

        this.pendingImages.forEach((image) => URL.revokeObjectURL(image.url));
        this.pendingImages = [];
      }

      m.route.set(app.route('marketplace.listing', { id }));
    } catch (error) {
      this.error = extractError(
        error,
        uploadPhase
          ? 'otaikajang-marketplace.forum.form.image_upload_failed'
          : 'otaikajang-marketplace.forum.form.validation_required'
      );
    } finally {
      this.saving = false;
      this.uploading = false;
      m.redraw();
    }
  }

  imagesField() {
    const total = this.totalImages();
    const busy = this.saving || this.uploading;

    return (
      <div className="Form-group MarketplaceForm-images">
        <label>{app.translator.trans('otaikajang-marketplace.forum.form.images_label')}</label>
        <p className="helpText">
          {app.translator.trans('otaikajang-marketplace.forum.form.images_help', { max: MAX_IMAGES })}
        </p>

        <div className="MarketplaceForm-imageActions">
          <input
            type="file"
            accept={ALLOWED_IMAGE_TYPES.join(',')}
            multiple
            className="MarketplaceForm-fileInput"
            oncreate={(vnode) => {
              this.fileInput = vnode.dom;
            }}
            onchange={(event) => {
              const input = event.target;
              this.addFiles(input.files);
              input.value = '';
            }}
          />
          <Button
            type="button"
            className="Button MarketplaceForm-addImagesButton"
            icon="fas fa-images"
            disabled={!this.canAddImages() || busy}
            onclick={() => {
              this.imageError = null;
              this.fileInput?.click();
            }}
          >
            {app.translator.trans('otaikajang-marketplace.forum.form.add_images_button')}
          </Button>
          <span className="MarketplaceForm-imageCount">
            {app.translator.trans('otaikajang-marketplace.forum.form.images_count', {
              count: total,
              max: MAX_IMAGES,
            })}
          </span>
        </div>

        {this.imageError ? (
          <Alert type="error" dismissible={false}>
            {this.imageError}
          </Alert>
        ) : null}

        {this.images.length || this.pendingImages.length ? (
          <div className="MarketplaceForm-imageList">
            {this.images.map((image) => (
              <div className="MarketplaceForm-imageItem" key={image.id}>
                <img src={image.url} alt={image.name || ''} />
                <Button
                  type="button"
                  className="Button Button--icon Button--danger MarketplaceForm-removeImage"
                  icon="fas fa-times"
                  title={extractText(
                    app.translator.trans('otaikajang-marketplace.forum.form.remove_image')
                  )}
                  aria-label={extractText(
                    app.translator.trans('otaikajang-marketplace.forum.form.remove_image')
                  )}
                  loading={this.removingImageId === image.id}
                  disabled={busy || this.removingImageId !== null}
                  onclick={() => this.removeExistingImage(image)}
                />
              </div>
            ))}

            {this.pendingImages.map((image, index) => (
              <div className="MarketplaceForm-imageItem MarketplaceForm-imageItem--pending" key={image.url}>
                <img src={image.url} alt={image.file.name} />
                <Button
                  type="button"
                  className="Button Button--icon Button--danger MarketplaceForm-removeImage"
                  icon="fas fa-times"
                  title={extractText(
                    app.translator.trans('otaikajang-marketplace.forum.form.remove_image')
                  )}
                  aria-label={extractText(
                    app.translator.trans('otaikajang-marketplace.forum.form.remove_image')
                  )}
                  disabled={busy}
                  onclick={() => this.removePendingImage(index)}
                />
              </div>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  view() {
    return (
      <PageStructure className="MarketplaceFormPage" sidebar={this.sidebar.bind(this)}>
        {this.content()}
      </PageStructure>
    );
  }

  sidebar() {
    return <IndexSidebar />;
  }

  content() {
    if (!canViewMarketplace()) {
      return (
        <Placeholder
          text={extractText(app.translator.trans('otaikajang-marketplace.forum.index.forbidden'))}
        />
      );
    }

    if (!app.session.user) {
      return (
        <div className="MarketplaceFormPage-guest">
          <Placeholder text={extractText(app.translator.trans('otaikajang-marketplace.forum.form.login_required'))} />
          <Button
            className="Button Button--primary"
            icon="fas fa-sign-in-alt"
            onclick={() => app.modal.show(() => import('flarum/forum/components/LogInModal'))}
          >
            {app.translator.trans('otaikajang-marketplace.forum.form.login_button')}
          </Button>
        </div>
      );
    }

    if (!canSubmitListing() && !this.isEdit) {
      return (
        <Placeholder
          text={extractText(app.translator.trans('otaikajang-marketplace.forum.form.permission_denied_submit'))}
        />
      );
    }

    if (this.loading) {
      return <LoadingIndicator display="block" />;
    }

    if (this.loadError) {
      return (
        <div className="MarketplaceFormPage-error">
          <Placeholder text={this.loadError} />
          <LinkButton className="Button" icon="fas fa-arrow-left" href={app.route('marketplace.dashboard')}>
            {app.translator.trans('otaikajang-marketplace.forum.dashboard.title')}
          </LinkButton>
        </div>
      );
    }

    const heading = this.isEdit
      ? app.translator.trans('otaikajang-marketplace.forum.form.edit_title')
      : app.translator.trans('otaikajang-marketplace.forum.form.create_title');
    const busy = this.saving || this.uploading;

    return (
      <div className="MarketplaceFormPage-body">
        <h1 className="MarketplaceFormPage-title">{heading}</h1>

        <Form className="MarketplaceForm">
          {this.error ? (
            <Alert type="error" dismissible={false}>
              {this.error}
            </Alert>
          ) : null}

          <div className="Form-group">
            <label for="marketplace-listing-title">
              {app.translator.trans('otaikajang-marketplace.forum.form.title_label')}
            </label>
            <Input
              value={this.title}
              inputAttrs={{ id: 'marketplace-listing-title' }}
              placeholder={extractText(
                app.translator.trans('otaikajang-marketplace.forum.form.title_placeholder')
              )}
              onchange={(value) => {
                this.title = value;
              }}
            />
          </div>

          <div className="Form-group">
            <label for="marketplace-listing-description">
              {app.translator.trans('otaikajang-marketplace.forum.form.description_label')}
            </label>
            <textarea
              id="marketplace-listing-description"
              className="FormControl"
              rows="5"
              value={this.description}
              placeholder={extractText(
                app.translator.trans('otaikajang-marketplace.forum.form.description_placeholder')
              )}
              oninput={(event) => {
                this.description = event.target.value;
              }}
            />
          </div>

          {this.imagesField()}

          <div className="Form-group">
            <label for="marketplace-listing-price">
              {app.translator.trans('otaikajang-marketplace.forum.form.price_label')}
            </label>
            <Input
              type="number"
              value={this.price}
              inputAttrs={{ id: 'marketplace-listing-price', min: '0', step: '0.01' }}
              onchange={(value) => {
                this.price = value;
              }}
            />
          </div>

          <div className="Form-group">
            <label for="marketplace-listing-type">
              {app.translator.trans('otaikajang-marketplace.forum.form.type_label')}
            </label>
            <Select
              id="marketplace-listing-type"
              options={{
                digital: extractText(app.translator.trans('otaikajang-marketplace.forum.form.type_digital')),
                physical: extractText(app.translator.trans('otaikajang-marketplace.forum.form.type_physical')),
                service: extractText(app.translator.trans('otaikajang-marketplace.forum.form.type_service')),
                subscription: extractText(app.translator.trans('otaikajang-marketplace.forum.form.type_subscription')),
              }}
              value={this.type}
              onchange={(value) => {
                this.type = value;
              }}
            />
          </div>

          <div className="Form-group">
            <label for="marketplace-listing-status">
              {app.translator.trans('otaikajang-marketplace.forum.form.status_label')}
            </label>
            <Select
              id="marketplace-listing-status"
              options={{
                draft: extractText(app.translator.trans('otaikajang-marketplace.forum.form.status_draft')),
                active: extractText(app.translator.trans('otaikajang-marketplace.forum.form.status_active')),
                archived: extractText(app.translator.trans('otaikajang-marketplace.forum.form.status_archived')),
                sold: extractText(app.translator.trans('otaikajang-marketplace.forum.form.status_sold')),
              }}
              value={this.status}
              onchange={(value) => {
                this.status = value;
              }}
            />
          </div>

          <div className="Form-group Form-controls MarketplaceForm-actions">
            <Button
              type="button"
              className="Button Button--primary"
              loading={busy}
              disabled={busy}
              onclick={this.submit.bind(this)}
            >
              {this.saving
                ? app.translator.trans(
                    this.uploading
                      ? 'otaikajang-marketplace.forum.form.uploading_images'
                      : 'otaikajang-marketplace.forum.form.saving'
                  )
                : app.translator.trans(
                    this.isEdit
                      ? 'otaikajang-marketplace.forum.form.submit_edit'
                      : 'otaikajang-marketplace.forum.form.submit_create'
                  )}
            </Button>
            <LinkButton
              className="Button"
              href={
                this.isEdit
                  ? app.route('marketplace.listing', { id: this.id })
                  : app.route('marketplace')
              }
            >
              {app.translator.trans('otaikajang-marketplace.forum.form.cancel')}
            </LinkButton>
          </div>
        </Form>
      </div>
    );
  }
}
