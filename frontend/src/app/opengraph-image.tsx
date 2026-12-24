import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'GoRido — Rent a Car, Hire Drivers, City-to-City Rides, Shuttles & Movers';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background: 'linear-gradient(135deg, #073E2E 0%, #0B6B4F 58%, #0E8562 100%)',
          color: '#FFFFFF',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '20px',
                backgroundColor: '#FFFFFF',
                color: '#0B6B4F',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '34px',
                fontWeight: 900,
              }}
            >
              G
            </div>
            <div style={{ fontSize: '42px', fontWeight: 800, letterSpacing: '-1px' }}>
              GoRido
            </div>
          </div>

          <div
            style={{
              padding: '10px 22px',
              borderRadius: '999px',
              backgroundColor: 'rgba(255,255,255,0.16)',
              color: '#FFC93C',
              fontSize: '20px',
              fontWeight: 700,
            }}
          >
            gorido.co &bull; Zero Commission Direct Marketplace
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', maxWidth: '960px' }}>
          <div
            style={{
              fontSize: '60px',
              fontWeight: 900,
              lineHeight: 1.1,
              letterSpacing: '-1.5px',
            }}
          >
            Rent Cars, Hire Drivers, Intercity Rides, Shuttles &amp; Movers.
          </div>
          <div style={{ fontSize: '26px', color: '#D7F3E7', lineHeight: 1.4 }}>
            Deal directly with verified car owners, chauffeurs &amp; transport operators across Pakistan &amp; worldwide.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
          {['Rent a Car', 'Hire a Driver', 'City to City', 'Pick & Drop Vans', 'Home Movers'].map(
            (pill) => (
              <div
                key={pill}
                style={{
                  padding: '12px 22px',
                  borderRadius: '16px',
                  backgroundColor: 'rgba(255,255,255,0.14)',
                  color: '#FFFFFF',
                  fontSize: '20px',
                  fontWeight: 700,
                }}
              >
                {pill}
              </div>
            )
          )}
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}

