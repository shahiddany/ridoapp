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
          background: 'linear-gradient(135deg, #0B1428 0%, #14213D 58%, #2A4070 100%)',
          color: '#FFFFFF',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            <div
              style={{
                width: '68px',
                height: '68px',
                borderRadius: '20px',
                backgroundColor: '#FFF7E8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="-60 -60 204 182"
                width="46"
                height="41"
              >
                <path
                  fill="#14213D"
                  d="M27 50.2V61.97C27 74.22 18.74 84.99 6.87 88.11C-4.93 91.22 -17.32 86 -23.42 75.44L-49.33 90.56C-36.34 112.95 -10.05 123.73 14.93 117.01C39.76 110.33 56.97 87.66 57 62C57 59.61 57 18.02 57 10.02C57 -9.33 72.69 -25 92.04 -25L91.96 -55C79.65 -54.98 67.37 -51.44 57 -44.77V-57H27V-50.2C9.4 -59.76 -12.22 -59.16 -29.36 -48.86C-46.47 -38.58 -57 -19.97 -57 0C-57 20.14 -46.28 38.89 -28.93 49.11C-11.86 59.17 9.56 59.67 27 50.2ZM-27 0C-27 -14.88 -14.88 -27 0 -27C14.88 -27 27 -14.88 27 0C27 14.88 14.88 27 0 27C-14.88 27 -27 14.88 -27 0Z"
                />
                <path
                  fill="#FFB020"
                  d="M103 -38C103 -27.53 111.53 -19 122 -19C132.47 -19 141 -27.53 141 -38C141 -48.47 132.47 -57 122 -57C111.53 -57 103 -48.47 103 -38Z"
                />
              </svg>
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
              color: '#FFB020',
              fontSize: '20px',
              fontWeight: 700,
            }}
          >
            gorido.co &bull; Verified Mobility &amp; Vehicle Rental Marketplace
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
          <div style={{ fontSize: '26px', color: '#DDE3EF', lineHeight: 1.4 }}>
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

