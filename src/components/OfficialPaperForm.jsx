import { forwardRef } from 'react';
import { CLUB_INFO, DECLARATION_TEXT } from '../constants/formConfig';
import { formatDateDDMMYYYY } from '../utils/imageUtils';

const PaperFieldRow = ({ number, label, value, rightContent }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'flex-end',
      gap: '8px',
      fontSize: '13.5px',
      lineHeight: '1.4',
      minHeight: '28px',
    }}
  >
    <div style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
      {number}. {label} :
    </div>
    <div
      style={{
        flex: 1,
        borderBottom: '1px dotted #000000',
        paddingBottom: '2px',
        paddingLeft: '6px',
        fontWeight: 500,
        minHeight: '20px',
      }}
    >
      {value || '\u00A0'}
    </div>
    {rightContent}
  </div>
);

const OfficialPaperForm = forwardRef(function OfficialPaperForm({ data }, ref) {
  const todayFormatted = formatDateDDMMYYYY(new Date());
  const dobFormatted = data.dob ? formatDateDDMMYYYY(data.dob) : '';
  const fullAddressLine = [
    data.address,
    data.po ? `P.O.- ${data.po}` : '',
    data.district ? `Dist.- ${data.district}` : '',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div
      ref={ref}
      style={{
        width: '794px',
        minHeight: '1123px',
        backgroundColor: '#ffffff',
        color: '#000000',
        padding: '28px',
        boxSizing: 'border-box',
        fontFamily: "'Times New Roman', Georgia, serif",
      }}
    >
      {/* Outer Official Form Frame */}
      <div
        style={{
          border: '2px solid #000000',
          padding: '20px 24px',
          minHeight: '1067px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#ffffff',
        }}
      >
        {/* Top Section: Main Application Form */}
        <div>
          {/* Top Header + Top-Right Photograph Box */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '16px',
            }}
          >
            <div style={{ flex: 1, textAlign: 'center', paddingTop: '4px' }}>
              <h2
                style={{
                  margin: 0,
                  fontSize: '25px',
                  fontWeight: 800,
                  letterSpacing: '0.8px',
                  lineHeight: 1.15,
                  color: '#000000',
                }}
              >
                {CLUB_INFO.title}
              </h2>
              <p
                style={{
                  margin: '5px 0 0',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  color: '#000000',
                }}
              >
                Estd.- 1952 &nbsp;|&nbsp; Regd. No.- S/IL/6804 of 2001-2002
              </p>
              <p
                style={{
                  margin: '3px 0 0',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: '#000000',
                }}
              >
                {CLUB_INFO.affiliation}
              </p>
              <p
                style={{
                  margin: '4px 0 0',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  letterSpacing: '0.4px',
                  color: '#000000',
                }}
              >
                {CLUB_INFO.paperAddress}
              </p>
            </div>

            {/* Top-Right Photo Box */}
            <div
              style={{
                width: '112px',
                height: '134px',
                border: '1.5px solid #000000',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                backgroundColor: '#ffffff',
              }}
            >
              {data.photoBase64 ? (
                <img
                  src={data.photoBase64}
                  alt="Applicant"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    objectPosition: '50% 18%',
                    display: 'block',
                  }}
                />
              ) : (
                <span style={{ fontSize: '11px', textAlign: 'center' }}>
                  PHOTOGRAPH
                </span>
              )}
            </div>
          </div>

          {/* Black Title Bar */}
          <div
            style={{
              backgroundColor: '#000000',
              color: '#ffffff',
              textAlign: 'center',
              fontWeight: 700,
              fontSize: '14px',
              letterSpacing: '1.2px',
              padding: '5px 10px',
              marginTop: '12px',
              marginBottom: '18px',
            }}
          >
            {CLUB_INFO.paperSectionTitle}
          </div>

          {/* Numbered Fields 1 to 10 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <PaperFieldRow
              number={1}
              label="Name of the Applicant (in Block Letters)"
              value={data.fullName}
            />

            <PaperFieldRow
              number={2}
              label="Father's / Mother's Name"
              value={data.guardianName}
            />

            <PaperFieldRow
              number={3}
              label="Address in Full"
              value={fullAddressLine}
            />

            {/* Row 4: Date of Birth, Age, Sex */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                gap: '12px',
                fontSize: '13.5px',
                lineHeight: '1.4',
                minHeight: '28px',
              }}
            >
              <div style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                4. Date of Birth :
              </div>
              <div
                style={{
                  width: '140px',
                  borderBottom: '1px dotted #000000',
                  paddingBottom: '2px',
                  paddingLeft: '6px',
                  fontWeight: 500,
                }}
              >
                {dobFormatted || '\u00A0'}
              </div>

              <div style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                Age :
              </div>
              <div
                style={{
                  width: '85px',
                  borderBottom: '1px dotted #000000',
                  paddingBottom: '2px',
                  paddingLeft: '6px',
                  fontWeight: 500,
                }}
              >
                {data.age ? `${data.age} Yrs` : '\u00A0'}
              </div>

              <div style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                Sex :
              </div>
              <div
                style={{
                  flex: 1,
                  borderBottom: '1px dotted #000000',
                  paddingBottom: '2px',
                  paddingLeft: '6px',
                  fontWeight: 500,
                }}
              >
                {data.sex || '\u00A0'}
              </div>
            </div>

            <PaperFieldRow
              number={5}
              label="Occupation"
              value={data.occupation}
            />

            <PaperFieldRow
              number={6}
              label="Blood Group"
              value={data.bloodGroup}
            />

            <PaperFieldRow
              number={7}
              label="Educational Qualification"
              value={data.education}
            />

            <PaperFieldRow
              number={8}
              label="Mobile No."
              value={data.mobile}
            />

            <PaperFieldRow number={9} label="Voter ID No." value="" />

            <PaperFieldRow number={10} label="Aadhaar No." value="" />
          </div>

          {/* Declaration Section */}
          <div style={{ marginTop: '22px' }}>
            <p
              style={{
                margin: 0,
                fontSize: '13px',
                lineHeight: 1.55,
                textAlign: 'justify',
              }}
            >
              <strong>Declaration :</strong> {DECLARATION_TEXT}
            </p>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-end',
                marginTop: '34px',
                fontSize: '13px',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div>
                  <strong>Date :</strong>{' '}
                  <span
                    style={{
                      display: 'inline-block',
                      minWidth: '110px',
                      borderBottom: '1px dotted #000000',
                      paddingLeft: '4px',
                    }}
                  >
                    {todayFormatted}
                  </span>
                </div>
                <div>
                  <strong>Place :</strong>{' '}
                  <span
                    style={{
                      display: 'inline-block',
                      minWidth: '110px',
                      borderBottom: '1px dotted #000000',
                      paddingLeft: '4px',
                    }}
                  >
                    Jateswar
                  </span>
                </div>
              </div>

              <div style={{ textAlign: 'center', minWidth: '200px' }}>
                <div
                  style={{
                    borderTop: '1px solid #000000',
                    paddingTop: '4px',
                    fontWeight: 600,
                    fontSize: '12.5px',
                  }}
                >
                  Signature of the applicant
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Dashed Cut-Line + Acknowledgment Section */}
        <div style={{ marginTop: '24px' }}>
          <div
            style={{
              borderTop: '2px dashed #000000',
              margin: '0 -8px 16px -8px',
              position: 'relative',
            }}
          />

          <div style={{ textAlign: 'center', marginBottom: '14px' }}>
            <span
              style={{
                fontSize: '15px',
                fontWeight: 800,
                letterSpacing: '1.5px',
                borderBottom: '1.5px solid #000000',
                paddingBottom: '2px',
              }}
            >
              ACKNOWLEDGMENT
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '18px',
            }}
          >
            {/* Left Acknowledgment Body */}
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minHeight: '145px',
              }}
            >
              <p
                style={{
                  margin: 0,
                  fontSize: '13.5px',
                  lineHeight: 1.85,
                  textAlign: 'justify',
                }}
              >
                I hereby declare that Sri / Smt.{' '}
                <span
                  style={{
                    fontWeight: 700,
                    borderBottom: '1px dotted #000000',
                    padding: '0 4px',
                  }}
                >
                  {data.fullName}
                </span>
                , S/D of{' '}
                <span
                  style={{
                    fontWeight: 700,
                    borderBottom: '1px dotted #000000',
                    padding: '0 4px',
                  }}
                >
                  {data.guardianName}
                </span>
                , of{' '}
                <span
                  style={{
                    fontWeight: 700,
                    borderBottom: '1px dotted #000000',
                    padding: '0 4px',
                  }}
                >
                  {data.address}
                </span>
                , P.O.{' '}
                <span
                  style={{
                    fontWeight: 700,
                    borderBottom: '1px dotted #000000',
                    padding: '0 4px',
                  }}
                >
                  {data.po}
                </span>
                , Dist.{' '}
                <span
                  style={{
                    fontWeight: 700,
                    borderBottom: '1px dotted #000000',
                    padding: '0 4px',
                  }}
                >
                  {data.district}
                </span>{' '}
                is personally known to me for .......... years.
              </p>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-end',
                  marginTop: '28px',
                  fontSize: '13px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    flex: 1,
                    paddingRight: '20px',
                  }}
                >
                  <div>
                    <strong>Date :</strong>{' '}
                    <span
                      style={{
                        display: 'inline-block',
                        minWidth: '100px',
                        borderBottom: '1px dotted #000000',
                        paddingLeft: '4px',
                      }}
                    >
                      {todayFormatted}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: '6px' }}>
                    <strong>Remarks :</strong>
                    <span
                      style={{
                        flex: 1,
                        borderBottom: '1px dotted #000000',
                        minWidth: '140px',
                      }}
                    >
                      {'\u00A0'}
                    </span>
                  </div>
                </div>

                <div style={{ textAlign: 'center', minWidth: '175px' }}>
                  <div
                    style={{
                      borderTop: '1px solid #000000',
                      paddingTop: '4px',
                      fontWeight: 700,
                      fontSize: '12.5px',
                    }}
                  >
                    President / Secretary
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom-Right Photograph Box */}
            <div
              style={{
                width: '100px',
                height: '120px',
                border: '1.5px solid #000000',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                backgroundColor: '#ffffff',
              }}
            >
              {data.photoBase64 ? (
                <img
                  src={data.photoBase64}
                  alt="Applicant acknowledgment"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    objectPosition: '50% 18%',
                    display: 'block',
                  }}
                />
              ) : (
                <span style={{ fontSize: '10px', textAlign: 'center' }}>
                  PHOTOGRAPH
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export default OfficialPaperForm;
