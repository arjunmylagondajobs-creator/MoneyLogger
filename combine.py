import os

def create_portable():
    with open('d:/MoneyLogger/index.html', 'r', encoding='utf-8') as f:
        html = f.read()
    with open('d:/MoneyLogger/style.css', 'r', encoding='utf-8') as f:
        css = f.read()
    with open('d:/MoneyLogger/app.js', 'r', encoding='utf-8') as f:
        js = f.read()
    
    # Inline CSS
    combined = html.replace('<link rel="stylesheet" href="style.css" />', f'<style>\n{css}\n</style>')
    # Inline JS
    combined = combined.replace('<script src="app.js"></script>', f'<script>\n{js}\n</script>')
    
    with open('d:/MoneyLogger/MoneyLogger_Portable.html', 'w', encoding='utf-8') as f:
        f.write(combined)
    print("Portable file created: d:/MoneyLogger/MoneyLogger_Portable.html")

if __name__ == "__main__":
    create_portable()
