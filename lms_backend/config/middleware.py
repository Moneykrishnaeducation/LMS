class MediaFrameMiddleware:
    """
    Middleware ensuring that uploaded media deliverables (PDFs, Word documents,
    Excel spreadsheets, images) are never blocked by X-Frame-Options headers when
    embedded inside frontend preview modals or iframes.
    """
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        if request.path.startswith('/media/'):
            # Strip X-Frame-Options header so browser iframes can render document previews
            if 'X-Frame-Options' in response:
                del response['X-Frame-Options']
            # Ensure PDF files are presented inline rather than triggering a forced download
            if request.path.lower().endswith('.pdf'):
                filename = request.path.split('/')[-1]
                response['Content-Disposition'] = f'inline; filename="{filename}"'
        return response
