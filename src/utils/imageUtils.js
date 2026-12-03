/**
 * Resizes and compresses an uploaded image file on the client side using HTML Canvas.
 * Max width: 500px, JPEG quality: 0.75.
 *
 * @param {File} file - Image file selected by the user
 * @param {number} maxWidth - Maximum output width in pixels
 * @param {number} quality - JPEG compression quality (0 to 1)
 * @returns {Promise<string>} Base64 data URL (data:image/jpeg;base64,...)
 */
export function compressImageToBase64(file, maxWidth = 500, quality = 0.75) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPG, PNG, etc.).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read the image file.'));

    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid or corrupted image file.'));

      img.onload = () => {
        let targetWidth = img.width;
        let targetHeight = img.height;

        if (targetWidth > maxWidth) {
          targetHeight = Math.round((img.height * maxWidth) / targetWidth);
          targetWidth = maxWidth;
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context is not available.'));
          return;
        }

        // Fill white background so transparent PNGs convert cleanly to JPEG
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        const base64 = canvas.toDataURL('image/jpeg', quality);
        resolve(base64);
      };

      img.src = event.target.result;
    };

    reader.readAsDataURL(file);
  });
}

/**
 * Calculates age in completed years from a YYYY-MM-DD date of birth string.
 *
 * @param {string} dobString
 * @returns {string} Calculated age as a string, or empty string if invalid
 */
export function calculateAgeFromDob(dobString) {
  if (!dobString) return '';
  const dob = new Date(dobString);
  if (Number.isNaN(dob.getTime())) return '';

  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age -= 1;
  }

  return age >= 0 ? String(age) : '';
}

/**
 * Formats a Date object or YYYY-MM-DD string as DD/MM/YYYY.
 *
 * @param {Date|string} input
 * @returns {string}
 */
export function formatDateDDMMYYYY(input = new Date()) {
  if (!input) return '';
  let dateObj;

  if (typeof input === 'string') {
    const parts = input.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    dateObj = new Date(input);
  } else {
    dateObj = input;
  }

  if (Number.isNaN(dateObj.getTime())) return '';
  const dd = String(dateObj.getDate()).padStart(2, '0');
  const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
  const yyyy = dateObj.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}
