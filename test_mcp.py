import urllib.request
import json
import ssl

url = "https://lab.leapter.com/runtime/api/v1/540b2547-96c4-46be-9064-fc993ce0768f/0b6cfb47-57c0-4414-a2eb-5f7b665bbc19/mcp"
headers = {
    "Authorization": "Bearer lpt_X9p8jm8yH2jc6dwi9VVB609lZk1tWL20sn8Sv3tubA",
    "Content-Type": "application/json"
}

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

def test_endpoint(payload=None, method='GET'):
    print(f"\n--- {method} REQUEST ---")
    data = json.dumps(payload).encode('utf-8') if payload is not None else None
    try:
        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        with urllib.request.urlopen(req, context=ctx) as response:
            print("Status:", response.status)
            print("Response:", response.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        print("HTTP Error Status:", e.code)
        print("Error Response:", e.read().decode('utf-8'))
    except Exception as e:
        print("Error:", e)

test_endpoint()
test_endpoint({}, 'POST')
test_endpoint({"message": "hello"}, 'POST')
test_endpoint({"query": "hello"}, 'POST')
test_endpoint({"prompt": "hello"}, 'POST')
