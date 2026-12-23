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
import { apiGet, apiSend, canSubmitListing, canViewMarketplace, extractError } from '../helpers/api';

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

  async loadListing() {
    this.loading = true;
    this.loadError = null;
    m.redraw();

    try {
      const payload = await apiGet(`/listings/${encodeURIComponent(this.id)}`);
      const attributes = payload?.data?.attributes || {};
      const canUpdate = !!attributes.canUpdate;

      if (!canUpdate) {
        this.loadError = extractText(
          app.translator.trans('otaikajang-marketplace.forum.form.permission_denied')
        );
        return;
      }

      this.title = attributes.title || '';
      this.description = attributes.description || '';
      this.price = String(Number(attributes.price ?? 0));
      this.type = attributes.type || 'digital';
      this.status = attributes.status || 'draft';
    } catch (error) {
      this.loadError = extractError(error, 'otaikajang-marketplace.forum.form.load_error');
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  async submit() {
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

      m.route.set(id ? app.route('marketplace.listing', { id }) : app.route('marketplace'));
    } catch (error) {
      this.error = extractError(error, 'otaikajang-marketplace.forum.form.validation_required');
    } finally {
      this.saving = false;
      m.redraw();
    }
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
              loading={this.saving}
              disabled={this.saving}
              onclick={this.submit.bind(this)}
            >
              {this.saving
                ? app.translator.trans('otaikajang-marketplace.forum.form.saving')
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
