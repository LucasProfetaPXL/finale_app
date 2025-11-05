import toast from 'react-hot-toast';

interface EmailRequest {
  to: string;
  subject: string;
  body: string;
  invoiceNumber: string;
  reminderType: 'first' | 'second' | 'final';
}

interface EmailResponse {
  success: boolean;
  messageId?: string;
  error?: string;
  sentAt?: string;
  emailBody?: string;
}

/**
 * Send a reminder email using Mailgun API directly
 */
export const sendReminderEmail = async (emailData: EmailRequest): Promise<EmailResponse> => {
  // Mailgun configuration from environment variables
  const mailgunApiKey = import.meta.env.VITE_MAILGUN_API_KEY;
  const mailgunDomain = import.meta.env.VITE_MAILGUN_DOMAIN;
  const mailgunSenderEmail = import.meta.env.VITE_MAILGUN_SENDER_EMAIL || `aproxx@${mailgunDomain}`;

  // Check if all required Mailgun configuration is present
  if (!mailgunApiKey || !mailgunDomain || mailgunDomain === 'your-mailgun-domain.com') {
    console.warn('⚠️ Mailgun not configured. Please set VITE_MAILGUN_API_KEY, VITE_MAILGUN_DOMAIN, and VITE_MAILGUN_SENDER_EMAIL in your .env file');
    
    // Simulate email for now
    const simulatedResult: EmailResponse = {
      success: true,
      messageId: `simulated_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      sentAt: new Date().toISOString(),
      emailBody: emailData.body
    };
    
    toast.success(
      `${emailData.reminderType === 'first' ? 'Eerste' :
        emailData.reminderType === 'second' ? 'Tweede' : 'Laatste'} herinnering gesimuleerd naar ${emailData.to} (configureer Mailgun in .env)`,
      { duration: 4000 }
    );
    
    return simulatedResult;
  }

  try {
    console.log('📧 Sending reminder email via Mailgun API...', {
      to: emailData.to,
      subject: emailData.subject,
      invoiceNumber: emailData.invoiceNumber,
      reminderType: emailData.reminderType,
      domain: mailgunDomain
    });

    // Prepare form data for Mailgun API
    const formData = new URLSearchParams();
    formData.append('from', `Aproxx <${mailgunSenderEmail}>`);
    formData.append('to', emailData.to);
    formData.append('subject', emailData.subject);
    formData.append('text', emailData.body);
    
    // Optional: Add HTML version for better formatting
    const htmlBody = emailData.body.replace(/\n/g, '<br>');
    formData.append('html', `<div style="font-family: Arial, sans-serif; line-height: 1.6;">${htmlBody}</div>`);

    // Send email via Mailgun API
    const response = await fetch(`https://api.mailgun.net/v3/${mailgunDomain}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + btoa(`api:${mailgunApiKey}`),
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: formData.toString()
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('❌ Mailgun API error:', data);
      
      // Handle specific Mailgun errors
      if (data.message && data.message.includes('Forbidden')) {
        throw new Error('Mailgun API key of domein is onjuist. Controleer je configuratie.');
      }
      
      if (data.message && data.message.includes('domain')) {
        throw new Error('Mailgun domein is niet geverifieerd. Controleer je domein in Mailgun dashboard.');
      }
      
      throw new Error(data.message || 'Failed to send email via Mailgun');
    }

    console.log('✅ Email successfully sent via Mailgun:', data);
    
    // Show success notification
    toast.success(
      `${emailData.reminderType === 'first' ? 'Eerste' :
        emailData.reminderType === 'second' ? 'Tweede' : 'Laatste'} herinnering verstuurd naar ${emailData.to}`,
      { duration: 4000 }
    );

    return {
      success: true,
      messageId: data.id,
      sentAt: new Date().toISOString(),
      emailBody: emailData.body
    };

  } catch (error) {
    console.error('❌ Error sending reminder email:', error);
    
    // Show error notification with specific message
    const errorMessage = error instanceof Error ? error.message : 'Onbekende fout bij versturen email';
    toast.error(`Fout bij versturen email: ${errorMessage}`, { duration: 6000 });
    
    return {
      success: false,
      error: errorMessage
    };
  }
};

/**
 * Test email configuration
 */
export const testEmailConfiguration = async (): Promise<boolean> => {
  try {
    // Get sender email from environment or use default test email
    const senderEmail = import.meta.env.VITE_MAILGUN_SENDER_EMAIL || 'test@aproxx.com';
    
    const testEmail: EmailRequest = {
      to: senderEmail, // Test naar je eigen email
      subject: 'Test Email Configuration - Aproxx Bordbeheer',
      body: `Dit is een test email om te controleren of de Mailgun integratie werkt.

Verzonden op: ${new Date().toLocaleString('nl-BE')}
Systeem: Aproxx Bordbeheer Systeem

Mailgun Configuratie:
- Domain: ${import.meta.env.VITE_MAILGUN_DOMAIN || 'Niet geconfigureerd'}
- Sender: ${senderEmail}

Als je deze email ontvangt, werkt de email configuratie correct!`,
      invoiceNumber: 'TEST001',
      reminderType: 'first'
    };

    const result = await sendReminderEmail(testEmail);
    
    if (result.success) {
      toast.success('Test email verstuurd! Controleer je inbox.');
    }
    
    return result.success;
  } catch (error) {
    console.error('Email configuration test failed:', error);
    toast.error('Test email mislukt');
    return false;
  }
};