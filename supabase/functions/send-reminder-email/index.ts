import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface EmailRequest {
  to: string;
  subject: string;
  body: string;
  invoiceNumber: string;
  reminderType: 'first' | 'second' | 'final';
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { to, subject, body, invoiceNumber, reminderType }: EmailRequest = await req.json()

    // Validate required fields
    if (!to || !subject || !body || !invoiceNumber) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Log the email that would be sent (for testing purposes)
    console.log('📧 Reminder email would be sent:', {
      to,
      subject,
      invoiceNumber,
      reminderType,
      timestamp: new Date().toISOString()
    })

    // In a production environment, you would integrate with an email service here
    // For example: SendGrid, Mailgun, AWS SES, etc.
    
    // For now, we'll simulate sending the email
    const emailResult = {
      success: true,
      messageId: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      to,
      subject,
      invoiceNumber,
      reminderType,
      sentAt: new Date().toISOString(),
      // Include the email body for verification
      emailBody: body
    }

    // Simulate a small delay as if sending email
    await new Promise(resolve => setTimeout(resolve, 500))

    return new Response(
      JSON.stringify(emailResult),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )

  } catch (error) {
    console.error('Error in send-reminder-email function:', error)
    
    return new Response(
      JSON.stringify({ 
        error: 'Internal server error',
        details: error.message 
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})