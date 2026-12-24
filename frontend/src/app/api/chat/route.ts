import { NextRequest, NextResponse } from 'next/server';
import { containsLink, containsMarkup, CHAT_SUSPENSION_HOURS } from '@/lib/chatPolicy';
import { logAuditEvent } from '@/lib/auditLogServer';
import { getChatSuspensionUntil, suspendChat } from '@/lib/chatSuspension';
import { getNeonSqlClient } from '@/lib/db';
import { SessionPayload } from '@/lib/session';
import {
  NO_STORE_HEADERS,
  jsonError,
  safeApiError,
  requireSession,
  validateCsrfOrigin,
  sanitizePlainText,
  isValidUuid,
} from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function normPhoneDigits(p: string | null | undefined): string {
  const digits = String(p || '').replace(/\D/g, '');
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) return '92' + digits.slice(1);
  return digits;
}

function isParticipant(conv: any, session: SessionPayload): boolean {
  if (session.role === 'SUPER_ADMIN' || session.role === 'AGENT') return true;
  const pIds: string[] = Array.isArray(conv.participant_ids) ? conv.participant_ids : [];
  if (pIds.includes(session.id)) return true;

  const userPhoneNorm = normPhoneDigits(session.phone);
  if (userPhoneNorm.length >= 9) {
    const phonesObj = conv.participant_phones || {};
    return Object.values(phonesObj).some((ph: any) => {
      const d = normPhoneDigits(String(ph));
      return d.length >= 9 && d.slice(-9) === userPhoneNorm.slice(-9);
    });
  }
  return false;
}

/**
 * GET /api/chat?conversationId=...
 * Enforces strict participant/admin authorization.
 */
export async function GET(req: NextRequest) {
  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const { searchParams } = new URL(req.url);
    const conversationId = searchParams.get('conversationId');
    const sql = getNeonSqlClient();

    if (conversationId) {
      const convRows = await sql`
        SELECT id, participant_ids, participant_phones
        FROM chat_conversations
        WHERE id = ${conversationId}
        LIMIT 1;
      `;

      if (convRows.length === 0) {
        return jsonError('Conversation not found.', 404);
      }

      if (!isParticipant(convRows[0], session)) {
        return jsonError('Forbidden: You are not a participant of this conversation.', 403);
      }

      const msgs = await sql`
        SELECT * FROM chat_messages
        WHERE conversation_id = ${conversationId} AND COALESCE(deleted, false) = false
        ORDER BY timestamp ASC
        LIMIT 300;
      `;
      const mapped = msgs.map((m: any) => ({
        id: m.id,
        conversationId: m.conversation_id,
        senderId: m.sender_id,
        senderName: m.sender_name,
        senderRole: m.sender_role,
        receiverId: m.receiver_id,
        receiverName: m.receiver_name,
        text: m.text,
        timestamp: Number(m.timestamp),
        timeStr: m.time_str,
        read: Boolean(m.read),
        ref: m.ref,
        expiresAt: Number(m.expires_at || Date.now() + 90 * 86400000),
      }));
      return NextResponse.json({ success: true, messages: mapped }, { headers: NO_STORE_HEADERS });
    }

    const allConvs = await sql`
      SELECT * FROM chat_conversations
      ORDER BY last_message_timestamp DESC
      LIMIT 150;
    `;

    const userConvs = allConvs.filter((c: any) => isParticipant(c, session));

    const mappedConvs = userConvs.map((c: any) => ({
      id: c.id,
      participantIds: c.participant_ids || [],
      participantNames: c.participant_names || {},
      participantRoles: c.participant_roles || {},
      participantPhones: c.participant_phones || {},
      about: c.about || '',
      bookingRef: c.booking_ref,
      bookingStatus: c.booking_status || 'Waiting for owner',
      itemDetails: c.item_details,
      dates: c.dates,
      bookingMetadata: c.booking_metadata || undefined,
      lastMessageText: c.last_message_text || '',
      lastMessageTimestamp: Number(c.last_message_timestamp || 0),
      unreadCountFor: c.unread_count_for || {},
      updatedAt: Number(c.last_message_timestamp || Date.now()),
    }));

    return NextResponse.json({ success: true, conversations: mappedConvs }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to load chat.');
  }
}

/**
 * POST /api/chat - start_or_open or send_message (derives sender identity strictly from session)
 */
export async function POST(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonError('Invalid JSON payload.', 400);
    }

    const sql = getNeonSqlClient();

    if (body.action === 'start_or_open') {
      const conv = body.conversation;
      const initialMsg = body.initialMessage;
      if (!conv?.id || typeof conv.id !== 'string') {
        return jsonError('Conversation payload required.', 400);
      }

      const convId = sanitizePlainText(conv.id, 120);
      const existingRows = await sql`
        SELECT id, participant_ids, participant_phones
        FROM chat_conversations
        WHERE id = ${convId}
        LIMIT 1;
      `;

      if (existingRows.length > 0 && !isParticipant(existingRows[0], session)) {
        return jsonError('Forbidden: You cannot modify another user\'s conversation.', 403);
      }

      const rawPIds: string[] = Array.isArray(conv.participantIds) ? conv.participantIds.map(String) : [];
      const participantIds = Array.from(new Set([session.id, ...rawPIds])).slice(0, 10);

      await sql`
        INSERT INTO chat_conversations (
          id, participant_ids, participant_names, participant_roles, participant_phones,
          about, booking_ref, booking_status, item_details, dates, booking_metadata,
          last_message_text, last_message_timestamp, unread_count_for, updated_at
        ) VALUES (
          ${convId},
          ${participantIds},
          ${JSON.stringify(conv.participantNames || {})}::jsonb,
          ${JSON.stringify(conv.participantRoles || {})}::jsonb,
          ${JSON.stringify(conv.participantPhones || {})}::jsonb,
          ${sanitizePlainText(conv.about, 200)},
          ${conv.bookingRef ? sanitizePlainText(conv.bookingRef, 60) : null},
          ${sanitizePlainText(conv.bookingStatus, 50) || 'Waiting for owner'},
          ${conv.itemDetails ? sanitizePlainText(conv.itemDetails, 250) : null},
          ${conv.dates ? sanitizePlainText(conv.dates, 100) : null},
          ${conv.bookingMetadata ? JSON.stringify(conv.bookingMetadata) : null}::jsonb,
          ${sanitizePlainText(conv.lastMessageText, 500)},
          ${Number(conv.lastMessageTimestamp || Date.now())},
          ${JSON.stringify(conv.unreadCountFor || {})}::jsonb,
          NOW()
        )
        ON CONFLICT (id) DO UPDATE SET
          last_message_text = COALESCE(NULLIF(EXCLUDED.last_message_text, ''), chat_conversations.last_message_text),
          last_message_timestamp = GREATEST(EXCLUDED.last_message_timestamp, chat_conversations.last_message_timestamp),
          booking_metadata = COALESCE(EXCLUDED.booking_metadata, chat_conversations.booking_metadata),
          updated_at = NOW();
      `;

      if (initialMsg?.id && initialMsg?.text) {
        const cleanText = sanitizePlainText(initialMsg.text, 2000);
        if (cleanText) {
          const initialReceiverId = sanitizePlainText(initialMsg.receiverId, 100);
          const savedInitialMessage = await sql`
            INSERT INTO chat_messages (
              id, conversation_id, sender_id, sender_name, sender_role,
              receiver_id, receiver_name, text, timestamp, time_str, read, ref, expires_at
            ) VALUES (
              ${sanitizePlainText(initialMsg.id, 100)},
              ${convId},
              ${session.id},
              ${session.name},
              ${session.role},
              ${initialReceiverId},
              ${sanitizePlainText(initialMsg.receiverName, 100)},
              ${cleanText},
              ${Number(initialMsg.timestamp || Date.now())},
              ${sanitizePlainText(initialMsg.timeStr, 40)},
              false,
              ${initialMsg.ref ? sanitizePlainText(initialMsg.ref, 100) : null},
              ${Number(initialMsg.expiresAt || Date.now() + 90 * 86400000)}
            )
            ON CONFLICT (id) DO NOTHING
            RETURNING id;
          `;
          if (
            savedInitialMessage.length > 0 &&
            initialReceiverId &&
            isValidUuid(initialReceiverId) &&
            initialReceiverId !== session.id &&
            participantIds.includes(initialReceiverId)
          ) {
            await sql`
              INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
              VALUES (
                ${initialReceiverId}::uuid,
                'MESSAGE',
                ${`New message from ${session.name}`},
                ${cleanText.slice(0, 300)},
                ${`/inbox?conv=${encodeURIComponent(convId)}`},
                FALSE
              );
            `.catch((error: unknown) => {
              console.error('Failed to notify new conversation recipient:', error);
            });

            // Server-side Neon DB Auto-Reply: if customer initiates chat with a partner who enabled Auto-Reply in role_preferences
            if (session.role === 'CUSTOMER') {
              const hostRows = await sql`
                SELECT id, full_name, business_name, phone, role, role_preferences
                FROM users
                WHERE id = ${initialReceiverId}::uuid AND deleted_at IS NULL
                LIMIT 1;
              `.catch(() => []);
              const host = hostRows[0];
              if (host && ['LISTER', 'DRIVER', 'PROVIDER'].includes(String(host.role).toUpperCase())) {
                const prefs = (host.role_preferences && typeof host.role_preferences === 'object') ? host.role_preferences : {};
                const autoEnabled = prefs.autoReplyEnabled !== false;
                if (autoEnabled) {
                  const firstName = String(session.name || 'Customer').split(' ')[0];
                  const listingLabel = sanitizePlainText(conv.about, 120) || 'your inquiry';
                  const hostPhone = String(host.phone || '');
                  const rawTpl = typeof prefs.autoReplyMessage === 'string' ? prefs.autoReplyMessage.trim() : '';
                  const autoText = rawTpl
                    ? rawTpl
                        .replace(/\{customer\}/gi, firstName)
                        .replace(/\{listing\}/gi, listingLabel)
                        .replace(/\{phone\}/gi, hostPhone)
                    : `Assalam-o-Alaikum ${firstName}! Thank you for inquiring about ${listingLabel}. We have received your message${hostPhone ? ` — for urgent confirmation you can also call or WhatsApp ${hostPhone}` : ''}.`;
                  const autoTs = Number(initialMsg.timestamp || Date.now()) + 500;
                  const autoMsgId = `msg-autoreply-${convId}-${autoTs}`;
                  await sql`
                    INSERT INTO chat_messages (
                      id, conversation_id, sender_id, sender_name, sender_role,
                      receiver_id, receiver_name, text, timestamp, time_str, read, ref, expires_at
                    ) VALUES (
                      ${autoMsgId},
                      ${convId},
                      ${host.id},
                      ${host.business_name || host.full_name || 'Verified Host'},
                      ${host.role},
                      ${session.id},
                      ${session.name},
                      ${sanitizePlainText(autoText, 1000)},
                      ${autoTs},
                      'Auto-Reply',
                      false,
                      ${initialMsg.ref ? sanitizePlainText(initialMsg.ref, 100) : null},
                      ${Date.now() + 90 * 86400000}
                    )
                    ON CONFLICT (id) DO NOTHING;
                  `.catch(() => {});
                  await sql`
                    UPDATE chat_conversations
                    SET last_message_text = ${sanitizePlainText(autoText, 500)},
                        last_message_timestamp = ${autoTs},
                        updated_at = NOW()
                    WHERE id = ${convId};
                  `.catch(() => {});
                }
              }
            }
          }
        }
      }

      return NextResponse.json({ success: true, conversationId: convId }, { headers: NO_STORE_HEADERS });
    }

    if (body.action === 'accept_booking') {
      const convId = sanitizePlainText(body.conversationId, 120);
      if (!convId) {
        return jsonError('conversationId is required.', 400);
      }

      const convRows = await sql`
        SELECT *
        FROM chat_conversations
        WHERE id = ${convId}
        LIMIT 1;
      `;
      if (convRows.length === 0) {
        return jsonError('Conversation not found.', 404);
      }
      const conv = convRows[0];
      if (!isParticipant(conv, session)) {
        return jsonError('Forbidden: You are not a participant of this conversation.', 403);
      }

      const participantIds: string[] = Array.isArray(conv.participant_ids)
        ? conv.participant_ids.map(String)
        : [];
      const participantRoles =
        conv.participant_roles && typeof conv.participant_roles === 'object'
          ? conv.participant_roles
          : {};
      const participantNames =
        conv.participant_names && typeof conv.participant_names === 'object'
          ? conv.participant_names
          : {};

      const customerId =
        participantIds.find(
          (pid) =>
            pid !== session.id &&
            String(participantRoles[pid] || '').toUpperCase() === 'CUSTOMER'
        ) ||
        participantIds.find((pid) => pid !== session.id) ||
        '';
      const customerName =
        (customerId && participantNames[customerId]) ||
        conv.booking_metadata?.customerName ||
        'Customer';

      const bookingRef = sanitizePlainText(conv.booking_ref || body.bookingRef || '', 60) || convId;
      const itemLabel =
        sanitizePlainText(
          conv.booking_metadata?.itemName || conv.about || conv.item_details || 'GoRido Booking',
          180
        ) || 'GoRido Booking';
      const ts = Date.now();
      const confirmText = `✅ Booking Confirmed by ${session.name} (Ref: ${bookingRef}).`;
      const msgId =
        sanitizePlainText(body.messageId, 100) ||
        `msg-conf-${ts}-${Math.floor(100 + Math.random() * 900)}`;

      await sql`
        INSERT INTO chat_messages (
          id, conversation_id, sender_id, sender_name, sender_role,
          receiver_id, receiver_name, text, timestamp, time_str, read, ref, expires_at
        ) VALUES (
          ${msgId},
          ${convId},
          ${session.id},
          ${session.name},
          ${session.role},
          ${customerId || 'all'},
          ${sanitizePlainText(customerName, 100)},
          ${confirmText},
          ${ts},
          ${sanitizePlainText(body.timeStr, 40) || new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })},
          false,
          ${bookingRef},
          ${ts + 90 * 86400000}
        )
        ON CONFLICT (id) DO NOTHING;
      `;

      const unreadKey = customerId && isValidUuid(customerId) ? customerId : '';
      if (unreadKey) {
        await sql`
          UPDATE chat_conversations
          SET
            booking_status = 'Confirmed',
            last_message_text = ${confirmText},
            last_message_timestamp = ${ts},
            unread_count_for = jsonb_set(
              COALESCE(unread_count_for, '{}'::jsonb),
              ARRAY[${unreadKey}],
              to_jsonb(COALESCE((unread_count_for->>${unreadKey})::int, 0) + 1)
            ),
            updated_at = NOW()
          WHERE id = ${convId};
        `;
      } else {
        await sql`
          UPDATE chat_conversations
          SET
            booking_status = 'Confirmed',
            last_message_text = ${confirmText},
            last_message_timestamp = ${ts},
            updated_at = NOW()
          WHERE id = ${convId};
        `;
      }

      // Infer canonical serviceType, dates, locations & amount from conversation metadata so chat-accepted bookings ALWAYS exist in `bookings`!
      const rawCat = String(
        conv.booking_metadata?.category ||
          conv.about ||
          bookingRef ||
          ''
      ).toLowerCase();
      const inferredServiceType =
        rawCat.includes('city_to_city') || rawCat.includes('city to city') || rawCat.includes('intercity') || bookingRef.toUpperCase().startsWith('C2C-') || bookingRef.toUpperCase().startsWith('SAFAR-IC-')
          ? 'CITY_TO_CITY'
          : rawCat.includes('shuttle') || rawCat.includes('pick_and_drop') || rawCat.includes('pick & drop') || bookingRef.toUpperCase().startsWith('SHT-')
          ? 'PICK_AND_DROP'
          : rawCat.includes('driver') || rawCat.includes('captain') || rawCat.includes('chauffeur') || bookingRef.toUpperCase().startsWith('DRV-')
          ? 'HIRE_A_DRIVER'
          : rawCat.includes('mover') || rawCat.includes('shifting') || rawCat.includes('cargo') || bookingRef.toUpperCase().startsWith('MOV-')
          ? 'HOME_SHIFTING'
          : 'RENT_A_CAR';

      const parseMetaDate = (val: unknown): string => {
        if (typeof val === 'string') {
          const trimmed = val.trim();
          if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
          const parsed = new Date(trimmed);
          if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
        }
        return new Date().toISOString().slice(0, 10);
      };
      const parseMetaAmount = (val: unknown): number => {
        if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0, val);
        if (typeof val === 'string') {
          const cleaned = val.replace(/,/g, '');
          const m = cleaned.match(/(\d+(?:\.\d+)?)/);
          if (m) return Math.max(0, Number(m[1]));
        }
        return 0;
      };

      const startDateIso = parseMetaDate(conv.booking_metadata?.pickupDate);
      const endDateIso = conv.booking_metadata?.returnDate
        ? parseMetaDate(conv.booking_metadata.returnDate)
        : startDateIso;
      const daysDiff = Math.max(
        1,
        Math.round((new Date(endDateIso).getTime() - new Date(startDateIso).getTime()) / 86_400_000) || 1
      );
      const baseEst = parseMetaAmount(conv.booking_metadata?.totalEstimate);
      const isPerDayEst = /\/\s*day/i.test(String(conv.booking_metadata?.totalEstimate || ''));
      const computedTotalPkr = isPerDayEst ? baseEst * daysDiff : baseEst;

      let pickupLoc = sanitizePlainText(conv.booking_metadata?.customerCity || 'Pakistan', 200) || 'Pakistan';
      let dropoffLoc = pickupLoc;
      const routeArrowMatch = itemLabel.match(/^(.+?)\s*(?:➔|->|to)\s*(.+?)(?:\s*\(|$)/i);
      if (routeArrowMatch) {
        pickupLoc = sanitizePlainText(routeArrowMatch[1], 120) || pickupLoc;
        dropoffLoc = sanitizePlainText(routeArrowMatch[2], 120) || pickupLoc;
      }

      const participantPhones =
        conv.participant_phones && typeof conv.participant_phones === 'object'
          ? conv.participant_phones
          : {};
      const resolvedCustPhone =
        (customerId && participantPhones[customerId]) ||
        conv.booking_metadata?.customerPhone ||
        null;
      const isDriverSession = String(session.role || '').toUpperCase() === 'DRIVER' || inferredServiceType === 'HIRE_A_DRIVER';

      // Sync or materialize authoritative booking row in Neon DB `bookings` table + Partner Permanent Sales Ledger!
      let syncedServiceType = inferredServiceType;
      if (bookingRef && isValidUuid(customerId) && isValidUuid(session.id)) {
        let matchedBookings = await sql`
          UPDATE bookings
          SET
            booking_status = 'CONFIRMED'::booking_status_enum,
            confirmed_at = COALESCE(confirmed_at, NOW()),
            updated_at = NOW()
          WHERE (
            booking_reference = ${bookingRef}
            OR (
              booking_status = 'PENDING'::booking_status_enum
              AND customer_id = ${customerId}::uuid
              AND (lister_id = ${session.id}::uuid OR driver_id = ${session.id}::uuid)
            )
          )
          RETURNING id, service_type;
        `.catch(() => []);

        if (matchedBookings.length === 0) {
          const safeRef = bookingRef.slice(0, 30);
          const insertedFromChat = await sql`
            INSERT INTO bookings (
              booking_reference, customer_id, lister_id, driver_id, service_type,
              listing_id, listing_title, start_date, end_date, days,
              pickup_location, dropoff_location, total_amount_pkr,
              payment_status, booking_status, confirmed_at,
              customer_name, customer_phone, special_requests, metadata
            ) VALUES (
              ${safeRef},
              ${customerId}::uuid,
              ${session.id}::uuid,
              ${isDriverSession ? session.id : null}::uuid,
              ${inferredServiceType},
              ${conv.booking_metadata?.listingId ? sanitizePlainText(conv.booking_metadata.listingId, 100) : null},
              ${itemLabel},
              ${startDateIso},
              ${endDateIso},
              ${daysDiff},
              ${pickupLoc},
              ${dropoffLoc},
              ${computedTotalPkr},
              'PAY_ON_PICKUP',
              'CONFIRMED'::booking_status_enum,
              NOW(),
              ${sanitizePlainText(customerName, 100) || 'Customer'},
              ${resolvedCustPhone ? sanitizePlainText(resolvedCustPhone, 20) : null},
              ${conv.booking_metadata?.serviceMode ? sanitizePlainText(conv.booking_metadata.serviceMode, 250) : null},
              ${JSON.stringify({ ...(conv.booking_metadata || {}), createdFromChatConfirmation: true, conversationId: convId })}::jsonb
            )
            ON CONFLICT (booking_reference) DO UPDATE SET
              booking_status = 'CONFIRMED'::booking_status_enum,
              confirmed_at = COALESCE(bookings.confirmed_at, NOW()),
              updated_at = NOW()
            RETURNING id, service_type;
          `.catch((err: unknown) => {
            console.error('Failed to materialize confirmed booking from chat:', err);
            return [];
          });
          matchedBookings = insertedFromChat;
        }

        if (matchedBookings.length > 0) {
          if (matchedBookings[0]?.service_type) {
            syncedServiceType = String(matchedBookings[0].service_type);
          }
          const { syncConfirmedBookingToPartnerLedger } = await import('@/lib/partnerLedgerSync');
          for (const mb of matchedBookings) {
            if (mb?.id) {
              await syncConfirmedBookingToPartnerLedger(sql, String(mb.id)).catch(() => {});
            }
          }
        }
      }

      // Dispatch instant BOOKING_CONFIRMED notification pointing directly to the exact Customer Booking Tab!
      if (isValidUuid(customerId) && customerId !== session.id) {
        const { resolveCustomerBookingTabUrl, formatServiceBadgeName } = await import('@/lib/bookingNotificationHelper');
        const targetTabUrl = resolveCustomerBookingTabUrl(syncedServiceType);
        const serviceLabel = formatServiceBadgeName(syncedServiceType);
        await sql`
          INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
          VALUES (
            ${customerId}::uuid,
            'BOOKING_CONFIRMED',
            ${`✅ ${serviceLabel} Confirmed (${bookingRef})`},
            ${`${session.name} accepted and confirmed your booking for "${itemLabel}" (Ref: ${bookingRef}). Tap to view your confirmed booking & history.`},
            ${targetTabUrl},
            FALSE
          );
        `.catch((err: unknown) => {
          console.error('Failed to insert chat booking confirmation notification:', err);
        });
      }

      return NextResponse.json(
        {
          success: true,
          conversationId: convId,
          bookingStatus: 'Confirmed',
          customerId,
          messageId: msgId,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // Default: send_message
    const msg = body.message;
    if (!msg?.conversationId || !msg?.text) {
      return jsonError('conversationId and text are required.', 400);
    }

    const suspendedUntil = await getChatSuspensionUntil(session.id);
    if (suspendedUntil) {
      return jsonError(
        `Messaging is suspended until ${suspendedUntil.toISOString()} because of a policy violation.`,
        403,
        { code: 'CHAT_SUSPENDED', until: suspendedUntil.toISOString() }
      );
    }
    const rawText = String(msg.text);
    if (containsMarkup(rawText)) {
      await suspendChat(session.id, 'Script or markup in chat message');
      void logAuditEvent({
        actorId: session.id,
        actorRole: session.role,
        actionType: 'CHAT_SECURITY_VIOLATION',
        targetResource: 'CHAT',
        resourceId: String(msg.conversationId).slice(0, 120),
      });
      return jsonError(
        `Your message was blocked because it contains code or scripts, which GoRido does not allow. Messaging is suspended for ${CHAT_SUSPENSION_HOURS} hours.`,
        403,
        { code: 'CHAT_SUSPENDED' }
      );
    }
    if (containsLink(rawText)) {
      return jsonError('Links are not allowed in chat messages. Please share details as plain text.', 400, { code: 'CHAT_LINK_BLOCKED' });
    }

    const convId = sanitizePlainText(msg.conversationId, 120);
    const cleanText = sanitizePlainText(msg.text, 2000);
    if (!cleanText) {
      return jsonError('Message text cannot be empty.', 400);
    }

    const msgId = sanitizePlainText(msg.id, 100) || `msg-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const ts = Date.now();

    const existingConv = await sql`
      SELECT id, participant_ids, participant_phones
      FROM chat_conversations
      WHERE id = ${convId}
      LIMIT 1;
    `;

    if (existingConv.length > 0) {
      if (!isParticipant(existingConv[0], session)) {
        return jsonError('Forbidden: You are not a participant of this conversation.', 403);
      }
    } else if (body.conversation) {
      const c = body.conversation;
      const rawPIds: string[] = Array.isArray(c.participantIds) ? c.participantIds.map(String) : [];
      const participantIds = Array.from(new Set([session.id, ...rawPIds])).slice(0, 10);

      await sql`
        INSERT INTO chat_conversations (
          id, participant_ids, participant_names, participant_roles, participant_phones,
          about, booking_ref, booking_status, item_details, dates, booking_metadata,
          last_message_text, last_message_timestamp, unread_count_for, updated_at
        ) VALUES (
          ${convId},
          ${participantIds},
          ${JSON.stringify(c.participantNames || {})}::jsonb,
          ${JSON.stringify(c.participantRoles || {})}::jsonb,
          ${JSON.stringify(c.participantPhones || {})}::jsonb,
          ${sanitizePlainText(c.about, 200)},
          ${c.bookingRef ? sanitizePlainText(c.bookingRef, 60) : null},
          ${sanitizePlainText(c.bookingStatus, 50) || 'Waiting for owner'},
          ${c.itemDetails ? sanitizePlainText(c.itemDetails, 250) : null},
          ${c.dates ? sanitizePlainText(c.dates, 100) : null},
          ${c.bookingMetadata ? JSON.stringify(c.bookingMetadata) : null}::jsonb,
          ${cleanText},
          ${ts},
          ${JSON.stringify(c.unreadCountFor || {})}::jsonb,
          NOW()
        )
        ON CONFLICT (id) DO NOTHING;
      `;
    } else {
      return jsonError('Conversation not found.', 404);
    }

    const receiverKey = sanitizePlainText(msg.receiverId, 100) || 'other';
    const savedMessage = await sql`
      WITH inserted AS (
      INSERT INTO chat_messages (
        id, conversation_id, sender_id, sender_name, sender_role,
        receiver_id, receiver_name, text, timestamp, time_str, read, ref, expires_at
      ) VALUES (
        ${msgId},
        ${convId},
        ${session.id},
        ${session.name},
        ${session.role},
        ${sanitizePlainText(msg.receiverId, 100)},
        ${sanitizePlainText(msg.receiverName, 100)},
        ${cleanText},
        ${ts},
        ${sanitizePlainText(msg.timeStr, 40)},
        false,
        ${msg.ref ? sanitizePlainText(msg.ref, 100) : null},
        ${Number(msg.expiresAt || Date.now() + 90 * 86400000)}
      )
      ON CONFLICT (id) DO NOTHING
      RETURNING id
      ), updated AS (
        UPDATE chat_conversations
        SET
          last_message_text = ${cleanText},
          last_message_timestamp = ${ts},
          unread_count_for = jsonb_set(
            COALESCE(unread_count_for, '{}'::jsonb),
            ARRAY[${receiverKey}],
            to_jsonb(COALESCE((unread_count_for->>${receiverKey})::int, 0) + 1)
          ),
          updated_at = NOW()
        WHERE id = ${convId} AND EXISTS (SELECT 1 FROM inserted)
        RETURNING id
      )
      SELECT id FROM inserted;
    `;

    if (savedMessage.length === 0) {
      const existingMessage = await sql`
        SELECT conversation_id, sender_id, receiver_id, text
        FROM chat_messages
        WHERE id = ${msgId}
        LIMIT 1;
      `;
      const original = existingMessage[0];
      if (
        !original ||
        original.conversation_id !== convId ||
        original.sender_id !== session.id ||
        original.receiver_id !== sanitizePlainText(msg.receiverId, 100) ||
        original.text !== cleanText
      ) {
        return jsonError('Message ID is already in use.', 409);
      }
      return NextResponse.json({ success: true, id: msgId }, { headers: NO_STORE_HEADERS });
    }

    const recipientId = sanitizePlainText(msg.receiverId, 100);
    const participantRows = await sql`
      SELECT participant_ids FROM chat_conversations WHERE id = ${convId} LIMIT 1;
    `;
    const participantIds: string[] = Array.isArray(participantRows[0]?.participant_ids)
      ? participantRows[0].participant_ids
      : [];
    if (
      savedMessage.length > 0 &&
      recipientId &&
      isValidUuid(recipientId) &&
      recipientId !== session.id &&
      participantIds.includes(recipientId)
    ) {
      await sql`
        INSERT INTO notifications (user_id, type, title, message, link_url, is_read)
        VALUES (
          ${recipientId}::uuid,
          'MESSAGE',
          ${`New message from ${session.name}`},
          ${cleanText.slice(0, 300)},
          ${`/inbox?conv=${encodeURIComponent(convId)}`},
          FALSE
        );
      `.catch((error: unknown) => {
        console.error('Failed to notify chat recipient:', error);
      });
    }

    return NextResponse.json({ success: true, id: msgId }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to send message.');
  }
}

/**
 * PATCH /api/chat - Mark conversation messages as read (participant/admin only)
 */
export async function PATCH(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const body = await req.json().catch(() => null);
    const conversationId = body?.conversationId ? sanitizePlainText(body.conversationId, 120) : '';
    if (!conversationId) {
      return jsonError('conversationId required.', 400);
    }

    const sql = getNeonSqlClient();
    const convRows = await sql`
      SELECT id, participant_ids, participant_phones
      FROM chat_conversations
      WHERE id = ${conversationId}
      LIMIT 1;
    `;
    if (convRows.length === 0) {
      return jsonError('Conversation not found.', 404);
    }
    if (!isParticipant(convRows[0], session)) {
      return jsonError('Forbidden: You are not a participant of this conversation.', 403);
    }

    await sql`
      UPDATE chat_messages
      SET read = true
      WHERE conversation_id = ${conversationId} AND sender_id <> ${session.id};
    `;
    await sql`
      UPDATE chat_conversations
      SET unread_count_for = jsonb_set(COALESCE(unread_count_for, '{}'::jsonb), ARRAY[${session.id}], '0'::jsonb)
      WHERE id = ${conversationId};
    `;

    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to update read status.');
  }
}

/**
 * DELETE /api/chat?conversationId=... (participant/admin only)
 */
export async function DELETE(req: NextRequest) {
  const csrfErr = validateCsrfOrigin(req);
  if (csrfErr) return csrfErr;

  const auth = await requireSession(req);
  if (auth.error) return auth.error;
  const { session } = auth;

  try {
    const conversationId = sanitizePlainText(new URL(req.url).searchParams.get('conversationId'), 120);
    if (!conversationId) {
      return jsonError('conversationId required.', 400);
    }

    const sql = getNeonSqlClient();
    const convRows = await sql`
      SELECT id, participant_ids, participant_phones
      FROM chat_conversations
      WHERE id = ${conversationId}
      LIMIT 1;
    `;
    if (convRows.length === 0) {
      return jsonError('Conversation not found.', 404);
    }
    if (!isParticipant(convRows[0], session)) {
      return jsonError('Forbidden: You are not a participant of this conversation.', 403);
    }

    await sql`UPDATE chat_messages SET deleted = true WHERE conversation_id = ${conversationId};`;
    await sql`UPDATE chat_conversations SET last_message_text = 'Chat history cleared' WHERE id = ${conversationId};`;
    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return safeApiError(error, 'Failed to clear chat history.');
  }
}
