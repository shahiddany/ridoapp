'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export interface UnifiedHomeCardItem {
  key: string;
  id: string;
  service: 'car' | 'drv' | 'ride' | 'van' | 'mov';
  serviceTypeLabel: string;
  href: string;
  title: string;
  image: string;
  isRealPhoto: boolean;
  initials: string;
  isVerified: boolean;
  plateMasked: string;
  tag: '' | 'top1' | 'fea' | 'bkd';
  tagLabel: string;
  isOff: boolean;
  facts: string[];
  placeLine: string;
  priceText: string;
  priceNum: number;
  unitText: string;
  ownerLabel: string;
  ownerName: string;
  phone: string;
  whatsappHref: string;
  isSaved: boolean;
}

export const WHATSAPP_SVG_PATH =
  'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z';

export const PHONE_SVG_PATH =
  'M6.500 3h3l1.600 4.600-2.300 1.700a13 13 0 0 0 5.900 5.900l1.700-2.300L21 14.500v3a3 3 0 0 1-3.300 3A16.500 16.500 0 0 1 3.500 6.300 3 3 0 0 1 6.500 3z';

export function formatPhoneForDisplay(rawPhone: string): string {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  let local = digits;
  if (local.startsWith('92') && local.length === 12) {
    local = `0${local.slice(2)}`;
  }
  if (local.length === 11 && local.startsWith('03')) {
    return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
  }
  return rawPhone || '0300 000 0000';
}

export function VerifiedSealBadge({ label }: { label: string }) {
  return (
    <div className="vf">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          className="vb1"
          d="M12 2l2.600 2 3.300-.200 1 3.100 2.700 1.900-1 3.200 1 3.200-2.700 1.900-1 3.100-3.300-.200L12 22l-2.600-2-3.300.200-1-3.100-2.700-1.900 1-3.200-1-3.200 2.700-1.900 1-3.100 3.300.200z"
        />
        <path className="vb2" d="M8 12.200l2.800 2.800 5.200-5.600" />
      </svg>
      {label}
    </div>
  );
}

export function HomeListingCard({
  card,
  variant,
  activeCallKey,
  copiedCallKey,
  onToggleSave,
  onCallAction,
  onWhatsAppAction,
  onMobilePhotoPreview,
  t,
}: {
  card: UnifiedHomeCardItem;
  variant: 'desktop' | 'mobile';
  activeCallKey: string;
  copiedCallKey: string;
  onToggleSave: (card: UnifiedHomeCardItem) => void;
  onCallAction: (card: UnifiedHomeCardItem, isPhoneViewport: boolean) => void;
  onWhatsAppAction: (card: UnifiedHomeCardItem) => void;
  onMobilePhotoPreview?: (card: UnifiedHomeCardItem) => void;
  t: (en: string, ur?: string) => string;
}) {
  const router = useRouter();
  const isPhone = variant === 'mobile';
  const isRevealed = !isPhone && activeCallKey === card.key;
  const isCopied = !isPhone && copiedCallKey === card.key;
  const formattedPhone = formatPhoneForDisplay(card.phone);
  const digits = Array.from(formattedPhone);

  const photoContent = (
    <>
      {card.image ? (
        <img src={card.image} alt="" loading="lazy" decoding="async" />
      ) : null}
      <em>{card.initials}</em>
      {card.isVerified ? <VerifiedSealBadge label={t('Verified', 'Verified')} /> : null}
      {card.plateMasked ? (
        <div className="np" aria-label={t('Number plate, partly hidden')}>
          {card.plateMasked}
        </div>
      ) : null}
      {card.tag ? (
        <span className={`tag ${card.tag}`}>{card.tagLabel}</span>
      ) : null}
    </>
  );

  return (
    <article className={`cx${card.isOff ? ' off' : ''}`}>
      {isPhone ? (
        <button
          type="button"
          className={`cph${card.isRealPhoto ? ' real' : ''}`}
          onClick={() =>
            onMobilePhotoPreview ? onMobilePhotoPreview(card) : undefined
          }
          aria-label={card.title}
        >
          {photoContent}
        </button>
      ) : (
        <div
          className={`cph${card.isRealPhoto ? ' real' : ''}`}
          role="link"
          tabIndex={0}
          aria-label={card.title}
          style={{ cursor: 'pointer' }}
          onClick={() => router.push(card.href)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') router.push(card.href);
          }}
        >
          {photoContent}
        </div>
      )}

      <button
        type="button"
        className={`hrt${card.isSaved ? ' on' : ''}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onToggleSave(card);
        }}
        aria-label={t('Save', 'Save karein')}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z" />
        </svg>
      </button>

      <div className="cib">
        <h3>
          <Link
            href={card.href}
            style={{ color: 'inherit', textDecoration: 'none' }}
          >
            {card.title}
          </Link>
        </h3>
        {card.facts.length > 0 ? (
          <div className="fx">
            {card.facts.map((fact, idx) => (
              <span key={idx} className="fq">
                {fact}
              </span>
            ))}
          </div>
        ) : (
          <div className="fx" />
        )}
        <p className="pcx">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 21s7-6.500 7-12a7 7 0 0 0-14 0c0 5.500 7 12 7 12zM12 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z" />
          </svg>
          <b>{card.placeLine}</b>
        </p>
        <div className="pw2">
          <div>
            <strong>{card.priceText}</strong>
            <small>{card.unitText}</small>
          </div>
          <div className="own">
            <small>{card.ownerLabel}</small>
            <b>{card.ownerName}</b>
          </div>
        </div>
      </div>

      <div className="bts">
        <button
          type="button"
          className={`b1${isRevealed || isCopied ? ' cop' : ''}`}
          onClick={() => onCallAction(card, isPhone)}
          aria-label={
            isRevealed ? `Copy ${formattedPhone}` : t('Call', 'Call')
          }
        >
          <i>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={PHONE_SVG_PATH} />
            </svg>
          </i>
          {!isRevealed || isCopied ? (
            <b>{isCopied ? t('Copied', 'Copy ho gaya') : t('Call', 'Call')}</b>
          ) : (
            <b className="num">
              {digits.map((ch, idx) => (
                <u
                  key={idx}
                  className={ch === ' ' ? 'dgt dsp' : 'dgt'}
                  style={{ animationDelay: `${idx * 28}ms` }}
                >
                  {ch}
                </u>
              ))}
            </b>
          )}
        </button>

        <a
          className={`b2${isRevealed || isCopied ? ' nx' : ''}`}
          href={card.whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onWhatsAppAction(card)}
          aria-label={t('Chat on WhatsApp')}
        >
          <i>
            <svg className="wa" viewBox="0 0 24 24" aria-hidden="true">
              <path d={WHATSAPP_SVG_PATH} />
            </svg>
          </i>
          <b>{t('WhatsApp', 'WhatsApp')}</b>
        </a>
      </div>
    </article>
  );
}

